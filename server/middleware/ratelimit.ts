interface RateLimitEntry {
  count: number
  firstRequest: number
}

const RATE_LIMIT_WINDOW = 60 * 1000 // 1分钟
const RATE_LIMIT_MAX = 5 // 每分钟最多5次

export default defineEventHandler(async (event) => {
  const path = event.path

  // 只对登录接口进行限流
  if (path === '/api/auth/login' && event.method === 'POST') {
    const { sso_kv } = event.context.cloudflare?.env || {}
    
    if (!sso_kv) {
      // 本地开发环境没有 KV，跳过限流
      return
    }

    const ip = getHeader(event, 'x-forwarded-for') || getHeader(event, 'x-real-ip') || 'unknown'
    const key = `ratelimit:login:${ip}`

    // 获取当前限流状态
    const entryStr = await sso_kv.get(key)

    if (entryStr) {
      const entry = JSON.parse(entryStr) as RateLimitEntry
      const now = Date.now()

      // 检查是否在限流窗口内
      if (now - entry.firstRequest < RATE_LIMIT_WINDOW) {
        if (entry.count >= RATE_LIMIT_MAX) {
          throw createError({
            statusCode: 429,
            message: '请求过于频繁，请稍后再试'
          })
        }

        // 增加计数
        entry.count++
        await sso_kv.put(key, JSON.stringify(entry), {
          expirationTtl: Math.ceil((RATE_LIMIT_WINDOW - (now - entry.firstRequest)) / 1000)
        })
      } else {
        // 窗口过期，重新开始计数
        await sso_kv.put(key, JSON.stringify({ count: 1, firstRequest: now }), {
          expirationTtl: 60
        })
      }
    } else {
      // 第一次请求
      await sso_kv.put(key, JSON.stringify({ count: 1, firstRequest: Date.now() }), {
        expirationTtl: 60
      })
    }
  }
})