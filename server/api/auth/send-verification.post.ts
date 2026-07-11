import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateNumericCode } from '../../utils/crypto'
import { sendEmail } from '../../utils/email'
import { verifyToken } from '../../utils/jwt'
import { eq } from 'drizzle-orm'

// 基本邮箱格式校验
const isValidEmail = (email: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)
    let { email } = body || {}

    // 若未提供 email，尝试从当前登录用户读取
    // 注意：01.auth.ts 中间件仅对 /api/admin、/admin、/oauth/authorize 设置 event.context.user，
    // 本接口路径不在其列，因此需要主动校验 access_token cookie 以获取当前登录用户。
    if (!email) {
      let userId: string | undefined
      const ctxUser = event.context.user as { userId?: string } | undefined
      if (ctxUser?.userId) {
        userId = ctxUser.userId
      } else {
        const accessToken = getCookie(event, 'access_token')
        if (accessToken) {
          const tokenPayload = await verifyToken(event, accessToken)
          if (tokenPayload?.userId) {
            userId = tokenPayload.userId
          }
        }
      }

      if (userId) {
        const db = useDB(event)
        const rows = await db.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1)
        const row = rows[0]
        if (row && row.email) {
          email = row.email
        }
      }
    }

    if (!email) {
      throw createError({
        statusCode: 400,
        message: '邮箱不能为空'
      })
    }

    if (!isValidEmail(email)) {
      throw createError({
        statusCode: 400,
        message: '邮箱格式不正确'
      })
    }

    // Cloudflare KV 绑定（sso_kv），使用可选链与 null 保护
    const kv = event.context.cloudflare?.env?.sso_kv
    if (!kv) {
      throw createError({
        statusCode: 500,
        message: 'KV 存储未配置'
      })
    }

    // 生成 6 位数字验证码
    const code = generateNumericCode(6)

    // 存入 KV：key 为 email_verify:{email}，TTL 1800 秒（30 分钟）
    // KV put 的 expirationTtl 最小为 60 秒
    const key = `email_verify:${email}`
    await kv.put(key, code, { expirationTtl: 1800 })

    // 使用 verify-email 模板发送验证邮件
    const result = await sendEmail(event, {
      to: email,
      templateName: 'verify-email',
      variables: { code }
    })

    if (!result.success) {
      throw createError({
        statusCode: 500,
        message: result.error || '验证邮件发送失败'
      })
    }

    return {
      success: true,
      message: '验证邮件已发送，请查收'
    }
  } catch (err: any) {
    if (err.statusCode) {
      throw err
    }
    console.error('Send verification error:', err?.message, err?.stack)
    throw createError({
      statusCode: 500,
      message: '服务器内部错误'
    })
  }
})
