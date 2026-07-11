import type { H3Event } from 'h3'
import { generateId } from './crypto'
import { getSecurityPolicy, getClientIp } from './security'

// 会话信息结构
export interface SessionInfo {
  sessionId: string
  userId: string
  username: string
  role: string
  loginTime: number
  ip: string
  userAgent: string
  expiresAt: number
}

// 本地开发环境无 KV 绑定时的内存兜底存储（带过期清理）
// expires 为 0 表示永不过期（用于索引 key）
interface MemoryEntry {
  value: string
  expires: number
}
const memoryStore = new Map<string, MemoryEntry>()
const MEMORY_CLEANUP_INTERVAL = 60_000
let lastMemoryCleanup = Date.now()

// KV 要求 expirationTtl >= 60 秒
const MIN_KV_TTL = 60

const getKvValue = async (env: any, key: string): Promise<string | null> => {
  if (env?.sso_kv) {
    return await env.sso_kv.get(key)
  }
  // 内存兜底
  const entry = memoryStore.get(key)
  if (!entry) return null
  if (entry.expires > 0 && entry.expires < Date.now()) {
    memoryStore.delete(key)
    return null
  }
  return entry.value
}

const setKvValue = async (env: any, key: string, value: string, ttlSeconds?: number): Promise<void> => {
  if (env?.sso_kv) {
    if (ttlSeconds && ttlSeconds > 0) {
      const ttl = Math.max(MIN_KV_TTL, ttlSeconds)
      await env.sso_kv.put(key, value, { expirationTtl: ttl })
    } else {
      await env.sso_kv.put(key, value)
    }
    return
  }
  // 内存兜底
  memoryStore.set(key, {
    value,
    expires: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : 0
  })
  // 定期清理过期项，避免内存泄漏
  const now = Date.now()
  if (now - lastMemoryCleanup > MEMORY_CLEANUP_INTERVAL) {
    lastMemoryCleanup = now
    for (const [k, v] of memoryStore) {
      if (v.expires > 0 && v.expires < now) memoryStore.delete(k)
    }
  }
}

const deleteKvValue = async (env: any, key: string): Promise<void> => {
  if (env?.sso_kv) {
    await env.sso_kv.delete(key)
    return
  }
  memoryStore.delete(key)
}

const ALL_SESSIONS_KEY = 'all_sessions'
const sessionKey = (sessionId: string): string => `session:${sessionId}`
const userSessionsKey = (userId: string): string => `user_sessions:${userId}`

const safeParseArray = (str: string | null): string[] => {
  if (!str) return []
  try {
    const parsed = JSON.parse(str)
    if (Array.isArray(parsed)) return parsed
  } catch {
    // 数据损坏则返回空数组
  }
  return []
}

/**
 * 创建会话，登录时调用。
 * 在 KV 中创建会话记录（带 TTL），并维护全局索引 all_sessions 和用户索引 user_sessions:{userId}。
 * 返回 sessionId。
 */
export const createSession = async (
  event: H3Event,
  userId: string,
  username: string,
  role: string
): Promise<string> => {
  const env = event.context.cloudflare?.env
  const policy = await getSecurityPolicy(event)
  const sessionTimeout = policy.sessionTimeout ?? 7200

  const sessionId = generateId()
  const now = Date.now()

  const sessionInfo: SessionInfo = {
    sessionId,
    userId,
    username,
    role,
    loginTime: now,
    ip: getClientIp(event),
    userAgent: (getHeader(event, 'user-agent') as string) || 'unknown',
    expiresAt: now + sessionTimeout * 1000
  }

  // 写入会话记录（带 TTL，到期后 KV 自动删除）
  await setKvValue(env, sessionKey(sessionId), JSON.stringify(sessionInfo), sessionTimeout)

  // 更新全局索引 all_sessions
  const allSessions = safeParseArray(await getKvValue(env, ALL_SESSIONS_KEY))
  allSessions.push(sessionId)
  await setKvValue(env, ALL_SESSIONS_KEY, JSON.stringify(allSessions))

  // 更新用户索引 user_sessions:{userId}
  const userSessions = safeParseArray(await getKvValue(env, userSessionsKey(userId)))
  userSessions.push(sessionId)
  await setKvValue(env, userSessionsKey(userId), JSON.stringify(userSessions))

  return sessionId
}

/**
 * 获取所有在线会话列表。
 * 遍历全局索引 all_sessions，逐个从 KV 读取会话详情，过滤掉已过期的。
 * 同时顺带清理全局索引中已失效的条目。
 */
export const getSessions = async (event: H3Event): Promise<SessionInfo[]> => {
  const env = event.context.cloudflare?.env

  const allSessions = safeParseArray(await getKvValue(env, ALL_SESSIONS_KEY))
  if (allSessions.length === 0) return []

  const now = Date.now()
  const validSessions: SessionInfo[] = []
  const validSessionIds: string[] = []

  for (const sessionId of allSessions) {
    const sessionStr = await getKvValue(env, sessionKey(sessionId))
    if (!sessionStr) continue // 已过期或已删除（KV TTL 自动清理）
    try {
      const info: SessionInfo = JSON.parse(sessionStr)
      if (info.expiresAt > now) {
        validSessions.push(info)
        validSessionIds.push(sessionId)
      }
    } catch {
      // 数据损坏跳过
    }
  }

  // 顺带清理全局索引：移除已过期或已删除的 sessionId
  if (validSessionIds.length !== allSessions.length) {
    await setKvValue(env, ALL_SESSIONS_KEY, JSON.stringify(validSessionIds))
  }

  return validSessions
}

/**
 * 删除指定会话（强制下线）。
 * 从 KV 删除会话记录，并从全局索引和用户索引中移除该 sessionId。
 */
export const deleteSession = async (event: H3Event, sessionId: string): Promise<void> => {
  const env = event.context.cloudflare?.env

  // 先读取会话信息以获取 userId（用于更新用户索引）
  const sessionStr = await getKvValue(env, sessionKey(sessionId))
  let userId: string | undefined
  if (sessionStr) {
    try {
      const info: SessionInfo = JSON.parse(sessionStr)
      userId = info.userId
    } catch {
      // 数据损坏继续清理索引
    }
  }

  // 删除会话记录
  await deleteKvValue(env, sessionKey(sessionId))

  // 从全局索引移除
  const allSessions = safeParseArray(await getKvValue(env, ALL_SESSIONS_KEY))
  if (allSessions.length > 0) {
    const filtered = allSessions.filter(id => id !== sessionId)
    if (filtered.length !== allSessions.length) {
      await setKvValue(env, ALL_SESSIONS_KEY, JSON.stringify(filtered))
    }
  }

  // 从用户索引移除
  if (userId) {
    const key = userSessionsKey(userId)
    const userSessions = safeParseArray(await getKvValue(env, key))
    if (userSessions.length > 0) {
      const filtered = userSessions.filter(id => id !== sessionId)
      if (filtered.length !== userSessions.length) {
        await setKvValue(env, key, JSON.stringify(filtered))
      }
    }
  }
}

/**
 * 清理过期会话：从 all_sessions 和 user_sessions:{userId} 索引中移除已过期的 sessionId。
 * 会话记录本身由 KV TTL 自动过期删除，此函数仅清理索引中的残留引用。
 */
export const cleanupExpiredSessions = async (event: H3Event): Promise<void> => {
  const env = event.context.cloudflare?.env

  const allSessions = safeParseArray(await getKvValue(env, ALL_SESSIONS_KEY))
  if (allSessions.length === 0) return

  const now = Date.now()
  const validSessionIds: string[] = []
  const expiredEntries: { sessionId: string; userId?: string }[] = []

  for (const sessionId of allSessions) {
    const sessionStr = await getKvValue(env, sessionKey(sessionId))
    if (!sessionStr) {
      // 已过期或已删除，不保留
      continue
    }
    try {
      const info: SessionInfo = JSON.parse(sessionStr)
      if (info.expiresAt > now) {
        validSessionIds.push(sessionId)
      } else {
        expiredEntries.push({ sessionId, userId: info.userId })
      }
    } catch {
      // 数据损坏不保留
    }
  }

  // 更新全局索引
  if (validSessionIds.length !== allSessions.length) {
    await setKvValue(env, ALL_SESSIONS_KEY, JSON.stringify(validSessionIds))
  }

  // 清理用户索引中的过期会话引用
  for (const { sessionId, userId } of expiredEntries) {
    if (!userId) continue
    const key = userSessionsKey(userId)
    const userSessions = safeParseArray(await getKvValue(env, key))
    if (userSessions.length === 0) continue
    const filtered = userSessions.filter(id => id !== sessionId)
    if (filtered.length !== userSessions.length) {
      await setKvValue(env, key, JSON.stringify(filtered))
    }
  }
}
