import type { H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import { securityPolicies, type SecurityPolicy } from '../../drizzle/schema'
import { useDB } from './db'

// 安全策略默认值（与 drizzle/schema.ts 中的 default 对齐）
// 当 security_policies 表中不存在 id='default' 的行时使用。
const DEFAULT_POLICY: SecurityPolicy = {
  id: 'default',
  minPasswordLength: 8,
  requireUppercase: 0,
  requireLowercase: 0,
  requireNumbers: 0,
  requireSpecialChars: 0,
  maxLoginAttempts: 5,
  lockoutDuration: 900,
  ipMode: 'disabled',
  ipList: null,
  sessionTimeout: 7200,
  updatedAt: Date.now()
}

/**
 * 读取安全策略（单行配置，id='default'）。
 * 若表或行不存在则返回默认值（fail-open，保证系统可用）。
 */
export const getSecurityPolicy = async (event: H3Event): Promise<SecurityPolicy> => {
  try {
    const db = useDB(event)
    const result = await db.select().from(securityPolicies).where(eq(securityPolicies.id, 'default')).limit(1)
    if (result.length > 0) {
      return result[0]!
    }
  } catch (error) {
    // 查询失败（如表不存在）时回退默认值，避免阻塞核心流程
    console.error('Failed to load security policy:', error)
  }
  return { ...DEFAULT_POLICY }
}

/**
 * 根据策略校验密码强度。
 * 校验项：最小长度、是否需要大写/小写/数字/特殊字符。
 */
export const validatePasswordStrength = (
  password: string,
  policy: SecurityPolicy
): { valid: boolean; message: string } => {
  const minLen = policy.minPasswordLength ?? 8

  if (password.length < minLen) {
    return { valid: false, message: `密码长度不能少于 ${minLen} 个字符` }
  }
  if (policy.requireUppercase && !/[A-Z]/.test(password)) {
    return { valid: false, message: '密码必须包含至少一个大写字母' }
  }
  if (policy.requireLowercase && !/[a-z]/.test(password)) {
    return { valid: false, message: '密码必须包含至少一个小写字母' }
  }
  if (policy.requireNumbers && !/[0-9]/.test(password)) {
    return { valid: false, message: '密码必须包含至少一个数字' }
  }
  if (policy.requireSpecialChars && !/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, message: '密码必须包含至少一个特殊字符' }
  }
  return { valid: true, message: '密码强度符合要求' }
}

// ===== 客户端 IP 获取 =====

/**
 * 从请求头获取客户端真实 IP。
 * 优先 Cloudflare 的 CF-Connecting-IP（不可被客户端伪造），
 * 其次取 X-Forwarded-For 的第一段，最后回退 'unknown'。
 */
export const getClientIp = (event: H3Event): string => {
  const cfIp = getHeader(event, 'cf-connecting-ip')
  if (cfIp) return cfIp as string
  const xff = getHeader(event, 'x-forwarded-for')
  if (xff) {
    const first = (xff as string).split(',')[0]
    return first ? first.trim() : 'unknown'
  }
  const xRealIp = getHeader(event, 'x-real-ip')
  if (xRealIp) return xRealIp as string
  return 'unknown'
}

// ===== IP 策略 =====

/**
 * 解析 ipList 字段为字符串数组。
 * 兼容 JSON 数组字符串与换行/逗号分隔的纯文本。
 */
const parseIpList = (ipList: string | null): string[] => {
  if (!ipList) return []
  try {
    const parsed = JSON.parse(ipList)
    if (Array.isArray(parsed)) {
      return parsed.map(ip => String(ip).trim()).filter(Boolean)
    }
  } catch {
    // 非 JSON，按分隔符解析
  }
  return ipList
    .split(/[\n,]/)
    .map(ip => ip.trim())
    .filter(Boolean)
}

/**
 * 根据 ipMode（disabled/blacklist/whitelist）和 ipList 检查当前 IP 是否允许访问。
 */
export const checkIpPolicy = (
  event: H3Event,
  policy: SecurityPolicy
): { allowed: boolean; message?: string } => {
  const ipMode = policy.ipMode ?? 'disabled'

  if (ipMode === 'disabled') {
    return { allowed: true }
  }

  const ipList = parseIpList(policy.ipList)

  // 白名单模式但列表为空：拒绝所有（避免误配置导致全开放）
  if (ipMode === 'whitelist' && ipList.length === 0) {
    return { allowed: false, message: '访问被拒绝：未配置允许的 IP 列表' }
  }

  // 黑名单模式但列表为空：允许所有
  if (ipMode === 'blacklist' && ipList.length === 0) {
    return { allowed: true }
  }

  const clientIp = getClientIp(event)

  if (ipMode === 'blacklist') {
    if (ipList.includes(clientIp)) {
      return { allowed: false, message: '访问被拒绝：您的 IP 已被限制' }
    }
    return { allowed: true }
  }

  if (ipMode === 'whitelist') {
    if (!ipList.includes(clientIp)) {
      return { allowed: false, message: '访问被拒绝：您的 IP 不在允许列表中' }
    }
    return { allowed: true }
  }

  return { allowed: true }
}

// ===== 登录失败锁定 =====

interface LoginFailEntry {
  count: number
  lockedUntil: number // 毫秒时间戳，0 表示未锁定
}

// 本地开发环境无 KV 绑定时的内存兜底存储（带过期清理）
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
  if (entry.expires < Date.now()) {
    memoryStore.delete(key)
    return null
  }
  return entry.value
}

const setKvValue = async (env: any, key: string, value: string, ttlSeconds: number): Promise<void> => {
  if (env?.sso_kv) {
    // KV 最小 TTL 为 60 秒
    const ttl = Math.max(MIN_KV_TTL, ttlSeconds)
    await env.sso_kv.put(key, value, { expirationTtl: ttl })
    return
  }
  // 内存兜底
  memoryStore.set(key, { value, expires: Date.now() + ttlSeconds * 1000 })
  // 定期清理过期项，避免内存泄漏
  const now = Date.now()
  if (now - lastMemoryCleanup > MEMORY_CLEANUP_INTERVAL) {
    lastMemoryCleanup = now
    for (const [k, v] of memoryStore) {
      if (v.expires < now) memoryStore.delete(k)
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

const failKey = (username: string): string => `login_fail:${username.toLowerCase()}`

/**
 * 检查用户是否被锁定。
 * 失败计数存于 KV（key: login_fail:{username}），无 KV 时回退内存存储。
 */
export const checkLoginLockout = async (
  event: H3Event,
  username: string
): Promise<{ locked: boolean; remainingAttempts: number; message?: string }> => {
  const env = event.context.cloudflare?.env
  const policy = await getSecurityPolicy(event)
  const maxAttempts = policy.maxLoginAttempts ?? 5
  const lockoutDurationMs = (policy.lockoutDuration ?? 900) * 1000

  const key = failKey(username)
  const entryStr = await getKvValue(env, key)

  if (!entryStr) {
    return { locked: false, remainingAttempts: maxAttempts }
  }

  let entry: LoginFailEntry
  try {
    const parsed = JSON.parse(entryStr)
    if (!parsed || typeof parsed.count !== 'number' || typeof parsed.lockedUntil !== 'number') {
      throw new Error('invalid')
    }
    entry = parsed
  } catch {
    // 数据损坏按未失败处理
    return { locked: false, remainingAttempts: maxAttempts }
  }

  const now = Date.now()

  // 仍在锁定期内
  if (entry.lockedUntil > now) {
    const remainingSeconds = Math.ceil((entry.lockedUntil - now) / 1000)
    return {
      locked: true,
      remainingAttempts: 0,
      message: `账号已被锁定，请在 ${remainingSeconds} 秒后重试`
    }
  }

  // 锁定已过期：清除计数，重新开始
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    await deleteKvValue(env, key)
    return { locked: false, remainingAttempts: maxAttempts }
  }

  // 未锁定，仅累计失败次数
  const remainingAttempts = Math.max(0, maxAttempts - entry.count)
  return { locked: false, remainingAttempts }
}

/**
 * 记录一次登录失败，若超过 maxLoginAttempts 则设置 lockedUntil。
 */
export const recordLoginFailure = async (
  event: H3Event,
  username: string,
  policy: SecurityPolicy
): Promise<void> => {
  const env = event.context.cloudflare?.env
  const maxAttempts = policy.maxLoginAttempts ?? 5
  const lockoutDurationMs = (policy.lockoutDuration ?? 900) * 1000

  const key = failKey(username)
  const entryStr = await getKvValue(env, key)

  let entry: LoginFailEntry = { count: 0, lockedUntil: 0 }

  if (entryStr) {
    try {
      const parsed = JSON.parse(entryStr)
      if (parsed && typeof parsed.count === 'number' && typeof parsed.lockedUntil === 'number') {
        entry = parsed
      }
    } catch {
      // 数据损坏则重新计数
    }
  }

  entry.count++

  // 超过最大失败次数则锁定
  if (entry.count >= maxAttempts) {
    entry.lockedUntil = Date.now() + lockoutDurationMs
  }

  // TTL：锁定时按锁定时长 + 60s 缓冲；未锁定时给 1 小时窗口让失败计数自然过期
  const ttl = entry.lockedUntil
    ? Math.ceil((entry.lockedUntil - Date.now()) / 1000) + 60
    : 3600

  await setKvValue(env, key, JSON.stringify(entry), ttl)
}

/**
 * 登录成功后清除失败计数。
 */
export const clearLoginFailures = async (event: H3Event, username: string): Promise<void> => {
  const env = event.context.cloudflare?.env
  const key = failKey(username)
  await deleteKvValue(env, key)
}
