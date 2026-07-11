import { webhooks } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

const MAX_NAME_LENGTH = 64
const MAX_URL_LENGTH = 2048
const MAX_SECRET_LENGTH = 256

const SUPPORTED_EVENTS = ['user.register', 'user.login'] as const

const isValidHttpUrl = (url: string): boolean => {
  try {
    const u = new URL(url)
    return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname
  } catch {
    return false
  }
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { id, name, url, secret, events: eventsList, enabled } = body || {}

  if (!id) {
    throw createError({ statusCode: 400, message: '缺少 Webhook ID' })
  }

  const db = useDB(event)

  const existing = await db.select().from(webhooks).where(eq(webhooks.id, id)).limit(1)
  if (existing.length === 0) {
    throw createError({ statusCode: 404, message: 'Webhook 不存在' })
  }

  const updateData: Record<string, any> = { updatedAt: Date.now() }

  if (name !== undefined) {
    if (typeof name !== 'string' || name.length > MAX_NAME_LENGTH) {
      throw createError({ statusCode: 400, message: '名称长度超出限制' })
    }
    updateData.name = name
  }

  if (url !== undefined) {
    if (typeof url !== 'string' || url.length > MAX_URL_LENGTH || !isValidHttpUrl(url)) {
      throw createError({ statusCode: 400, message: 'URL 格式无效' })
    }
    updateData.url = url
  }

  if (secret !== undefined) {
    if (secret !== null && secret !== '' && (typeof secret !== 'string' || secret.length > MAX_SECRET_LENGTH)) {
      throw createError({ statusCode: 400, message: '密钥长度超出限制' })
    }
    updateData.secret = secret || null
  }

  if (eventsList !== undefined) {
    if (!Array.isArray(eventsList) || eventsList.length === 0) {
      throw createError({ statusCode: 400, message: '请至少选择一个订阅事件' })
    }
    for (const evt of eventsList) {
      if (!SUPPORTED_EVENTS.includes(evt)) {
        throw createError({ statusCode: 400, message: `不支持的事件类型: ${evt}` })
      }
    }
    updateData.events = JSON.stringify(eventsList)
  }

  if (enabled !== undefined) {
    updateData.enabled = enabled === '启用' || enabled === true || enabled === 1 ? 1 : 0
  }

  await db.update(webhooks).set(updateData).where(eq(webhooks.id, id))

  return {
    success: true,
    message: 'Webhook 更新成功'
  }
})