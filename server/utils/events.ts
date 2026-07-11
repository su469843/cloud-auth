import type { H3Event } from 'h3'
import { webhooks, events, webhookLogs } from '../../drizzle/schema'
import { useDB } from './db'
import { generateId } from './crypto'
import { eq } from 'drizzle-orm'

const MAX_RETRIES = 3
const RETRY_BASE_MS = 1000

// 使用 Web Crypto API 计算 HMAC-SHA256 签名
async function computeHmac(secret: string, body: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(body))
  const hex = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('')
  return `v1=${hex}`
}

interface EventRecord {
  id: string
  eventName: string
  userId: string | null
  payload: string | null
  createdAt: number
}

// 发送单个 Webhook，带重试机制
async function sendWebhook(
  db: ReturnType<typeof useDB>,
  wh: typeof webhooks.$inferSelect,
  eventRecord: EventRecord
): Promise<void> {
  const body = JSON.stringify({
    eventName: eventRecord.eventName,
    timestamp: eventRecord.createdAt,
    data: {
      userId: eventRecord.userId,
      payload: eventRecord.payload ? JSON.parse(eventRecord.payload) : null
    }
  })

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'CloudAuth-Webhook/1.0'
  }

  if (wh.secret) {
    headers['X-CloudAuth-Signature'] = await computeHmac(wh.secret, body)
  }

  let lastError = ''
  let lastCode = 0

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(wh.url, { method: 'POST', headers, body })
      lastCode = res.status
      if (res.ok) {
        await db.insert(webhookLogs).values({
          id: generateId(),
          webhookId: wh.id,
          eventId: eventRecord.id,
          status: 'sent',
          responseCode: res.status,
          createdAt: Date.now()
        })
        return
      }
      lastError = `HTTP ${res.status}`
    } catch (err: any) {
      lastError = err?.message || String(err)
    }

    if (attempt < MAX_RETRIES) {
      // 指数退避: 1s, 2s, 4s
      await new Promise(r => setTimeout(r, RETRY_BASE_MS * Math.pow(2, attempt)))
    }
  }

  // 所有重试均失败
  await db.insert(webhookLogs).values({
    id: generateId(),
    webhookId: wh.id,
    eventId: eventRecord.id,
    status: 'failed',
    responseCode: lastCode || 0,
    error: lastError || 'Unknown error',
    createdAt: Date.now()
  })
}

/**
 * 触发事件：写入事件记录，并异步推送匹配的 Webhook（fire-and-forget，不阻塞主请求）
 */
export async function triggerEvent(
  event: H3Event,
  eventName: string,
  userId?: string,
  payload?: Record<string, unknown>
): Promise<void> {
  const db = useDB(event)
  const eventId = generateId()
  const now = Date.now()
  const payloadStr = payload ? JSON.stringify(payload) : null

  // 写入事件记录
  await db.insert(events).values({
    id: eventId,
    eventName,
    userId: userId || null,
    payload: payloadStr,
    createdAt: now
  })

  // 查找所有启用的 Webhook
  const allWebhooks = await db.select().from(webhooks).where(eq(webhooks.enabled, 1))

  // 过滤出订阅了该事件的 Webhook
  const subscribed = allWebhooks.filter(w => {
    try {
      const evts: string[] = JSON.parse(w.events)
      return evts.includes(eventName)
    } catch {
      return false
    }
  })

  if (subscribed.length === 0) return

  const eventRecord: EventRecord = {
    id: eventId,
    eventName,
    userId: userId || null,
    payload: payloadStr,
    createdAt: now
  }

  // Fire-and-forget：不阻塞主请求，失败不影响主流程
  const fire = async () => {
    await Promise.allSettled(subscribed.map(w => sendWebhook(db, w, eventRecord)))
  }

  // 使用 waitUntil 延长 Worker 生命周期（Cloudflare Workers），否则普通 fire-and-forget
  if (typeof (event as any).waitUntil === 'function') {
    (event as any).waitUntil(fire())
  } else {
    fire().catch(err => console.error('Webhook delivery error:', err?.message || err))
  }
}