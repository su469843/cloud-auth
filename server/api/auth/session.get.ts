import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { verifyToken } from '../../utils/jwt'
import { eq } from 'drizzle-orm'

// 简单内存缓存：将用户封禁状态短 TTL 缓存（30秒），减少每次页面跳转对 D1 的查询压力。
// JWT 本身已签名可信，仅在短窗口内校验用户是否被封禁/删除。
interface SessionCacheEntry {
  valid: boolean
  user?: {
    id: string
    username: string
    email: string | null
    nickname: string | null
    role: string | null
  }
  expiresAt: number
}

const SESSION_CACHE_TTL = 30 * 1000 // 30秒
const sessionCache = new Map<string, SessionCacheEntry>()

export default defineEventHandler(async (event) => {
  const accessToken = getCookie(event, 'access_token')

  if (!accessToken) {
    return {
      authenticated: false,
      user: null
    }
  }

  const payload = await verifyToken(event, accessToken)

  if (!payload) {
    return {
      authenticated: false,
      user: null
    }
  }

  // 命中缓存且未过期则直接返回，避免每次跳转都查 D1
  // 仅缓存有效结果（valid: true）；无效结果不缓存，避免 D1 瞬时错误导致 30 秒内持续登出
  const cached = sessionCache.get(payload.userId)
  const now = Date.now()
  if (cached && cached.expiresAt > now && cached.valid) {
    return {
      authenticated: true,
      user: cached.user
    }
  }

  const db = useDB(event)
  const user = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1)

  const entry: SessionCacheEntry = {
    valid: false,
    expiresAt: now + SESSION_CACHE_TTL
  }

  if (user.length > 0 && user[0]!.status !== 0) {
    entry.valid = true
    entry.user = {
      id: user[0]!.id,
      username: user[0]!.username,
      email: user[0]!.email,
      nickname: user[0]!.nickname,
      role: user[0]!.role
    }
  }

  sessionCache.set(payload.userId, entry)

  return {
    authenticated: entry.valid,
    user: entry.valid ? entry.user : null
  }
})
