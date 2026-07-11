interface RateLimitEntry {
  count: number
  firstRequest: number
}

const RATE_LIMIT_WINDOW = 60 * 1000 // 1分钟
const RATE_LIMIT_MAX = 5 // 每分钟最多5次
// KV 要求 expirationTtl >= 60 秒
const MIN_KV_TTL = 60

// 获取客户端真实 IP：优先 Cloudflare 的 CF-Connecting-IP（不可被客户端伪造），
// 其次取 XFF 的第一段（最左侧为原始客户端），最后回退 'unknown'。
const getClientIp = (event: any): string => {
  const cfIp = getHeader(event, 'cf-connecting-ip')
  if (cfIp) return cfIp as string
  const xff = getHeader(event, 'x-forwarded-for')
  if (xff) return (xff as string).split(',')[0].trim()
  const xRealIp = getHeader(event, 'x-real-ip')
  if (xRealIp) return xRealIp as string
  return 'unknown'
}

// 通用的 KV 限流实现：失败开放（fail-open），避免 KV 故障导致正常请求被拒绝
// 返回 true 表示已超出限流应拒绝；false 表示放行
export const checkRateLimit = async (
  kv: KVNamespace | undefined,
  key: string,
  max: number = RATE_LIMIT_MAX,
  windowMs: number = RATE_LIMIT_WINDOW
): Promise<boolean> => {
  if (!kv) return false

  const entryStr = await kv.get(key)
  const now = Date.now()

  if (entryStr) {
    let entry: RateLimitEntry
    try {
      entry = JSON.parse(entryStr) as RateLimitEntry
      if (!entry || typeof entry.count !== 'number' || typeof entry.firstRequest !== 'number') {
        throw new Error('invalid')
      }
    } catch {
      await kv.put(key, JSON.stringify({ count: 1, firstRequest: now }), {
        expirationTtl: MIN_KV_TTL
      })
      return false
    }

    if (now - entry.firstRequest < windowMs) {
      if (entry.count >= max) return true
      entry.count++
      await kv.put(key, JSON.stringify(entry), {
        expirationTtl: Math.max(MIN_KV_TTL, Math.ceil((windowMs - (now - entry.firstRequest)) / 1000))
      })
    } else {
      await kv.put(key, JSON.stringify({ count: 1, firstRequest: now }), {
        expirationTtl: MIN_KV_TTL
      })
    }
  } else {
    await kv.put(key, JSON.stringify({ count: 1, firstRequest: now }), {
      expirationTtl: MIN_KV_TTL
    })
  }
  return false
}

export default defineEventHandler(async (event) => {
  const path = event.path

  // 对登录与注册接口进行限流
  const isLogin = path === '/api/auth/login' && event.method === 'POST'
  const isRegister = path === '/api/auth/register' && event.method === 'POST'
  if (!isLogin && !isRegister) return

  const { sso_kv } = event.context.cloudflare?.env || {}

  const ip = getClientIp(event)
  const action = isLogin ? 'login' : 'register'
  const key = `ratelimit:${action}:${ip}`

  const limited = await checkRateLimit(sso_kv, key)
  if (limited) {
    throw createError({
      statusCode: 429,
      message: '请求过于频繁，请稍后再试'
    })
  }
})
