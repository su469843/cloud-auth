import { generateNumericCode } from '../../utils/crypto'
import { sendSmsCode } from '../../utils/sms'
import { checkRateLimit } from '../../middleware/ratelimit'

// 中国大陆手机号格式校验
const isValidPhone = (phone: string): boolean => {
  return /^1[3-9]\d{9}$/.test(phone)
}

// 获取客户端真实 IP
const getClientIp = (event: any): string => {
  const cfIp = getHeader(event, 'cf-connecting-ip')
  if (cfIp) return cfIp as string
  const xff = getHeader(event, 'x-forwarded-for')
  if (xff) return (xff as string).split(',')[0]!.trim()
  return 'unknown'
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { phone } = body || {}

  if (!phone || !isValidPhone(String(phone))) {
    throw createError({
      statusCode: 400,
      message: '请输入有效的手机号'
    })
  }

  const { sso_kv } = event.context.cloudflare?.env || {}
  if (!sso_kv) {
    throw createError({
      statusCode: 500,
      message: 'KV 未配置，无法发送验证码'
    })
  }

  const phoneStr = String(phone)
  const ip = getClientIp(event)

  // 限流：同一 IP 每分钟最多 5 次，同一手机号每分钟最多 1 次
  const ipLimited = await checkRateLimit(sso_kv, `ratelimit:sms:ip:${ip}`, 5, 60 * 1000)
  if (ipLimited) {
    throw createError({ statusCode: 429, message: '请求过于频繁，请稍后再试' })
  }

  const phoneLimited = await checkRateLimit(sso_kv, `ratelimit:sms:phone:${phoneStr}`, 1, 60 * 1000)
  if (phoneLimited) {
    throw createError({ statusCode: 429, message: '该手机号发送过于频繁，请稍后再试' })
  }

  // 生成 6 位数字验证码
  const code = generateNumericCode(6)

  // 存入 KV，5 分钟过期
  await sso_kv.put(`phone_code:${phoneStr}`, code, { expirationTtl: 300 })

  // 发送短信
  const result = await sendSmsCode(event, phoneStr, code)

  if (!result.success) {
    // 开发环境下返回验证码便于调试（生产环境不返回）
    if (process.env.NODE_ENV !== 'production') {
      return { success: false, error: result.error, debugCode: code }
    }
    throw createError({
      statusCode: 500,
      message: result.error || '短信发送失败，请稍后重试'
    })
  }

  return { success: true, message: '验证码已发送' }
})
