import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateToken } from '../../utils/crypto'
import { sendEmail } from '../../utils/email'
import { eq } from 'drizzle-orm'

// 重置密码 token 在 KV 中的 TTL：30 分钟
const RESET_TOKEN_TTL = 1800

// 安全提示消息：无论用户是否存在都返回相同内容，防止用户枚举
const SUCCESS_MESSAGE = '如果该邮箱已注册，您将收到密码重置邮件'

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)
    const { email } = body || {}

    if (!email || typeof email !== 'string') {
      throw createError({
        statusCode: 400,
        message: '邮箱不能为空'
      })
    }

    const normalizedEmail = email.trim().toLowerCase()

    const db = useDB(event)

    // 查找邮箱对应的用户
    const userRows = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1)

    // 仅在用户存在时生成 token 并发送重置邮件
    if (userRows.length > 0) {
      const user = userRows[0]!
      const token = generateToken()

      const kv = event.context.cloudflare?.env?.sso_kv
      if (kv) {
        const value = JSON.stringify({ userId: user.id, token })
        // KV 最小 TTL 为 60 秒，1800 秒满足要求
        await kv.put(`reset_pwd:${normalizedEmail}`, value, { expirationTtl: RESET_TOKEN_TTL })
      }

      // 发送重置邮件：失败不改变返回消息，仍返回统一成功提示以防用户枚举
      try {
        await sendEmail(event, {
          to: normalizedEmail,
          templateName: 'reset-password',
          variables: { token, code: token }
        })
      } catch (emailErr: any) {
        console.error('Failed to send reset password email:', emailErr?.message)
      }
    }

    return {
      success: true,
      message: SUCCESS_MESSAGE
    }
  } catch (err: any) {
    if (err.statusCode) {
      throw err
    }
    console.error('Forgot password error:', err?.message, err?.stack)
    throw createError({
      statusCode: 500,
      message: '服务器内部错误'
    })
  }
})
