import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

// 恒定时间比较，避免时序侧信道泄露验证码匹配信息
const constantTimeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false
  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return result === 0
}

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)
    const { email, code } = body || {}

    if (!email || !code) {
      throw createError({
        statusCode: 400,
        message: '邮箱和验证码不能为空'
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

    const key = `email_verify:${email}`
    const storedCode = await kv.get(key)

    if (!storedCode) {
      throw createError({
        statusCode: 400,
        message: '验证码已过期或不存在，请重新发送'
      })
    }

    // 恒定时间比较，防止时序攻击
    if (!constantTimeEqual(String(code), String(storedCode))) {
      throw createError({
        statusCode: 400,
        message: '验证码不正确'
      })
    }

    // 验证码匹配：更新 users 表的 emailVerified = 1（通过 email 查找用户）
    const db = useDB(event)
    await db.update(users).set({ emailVerified: 1 }).where(eq(users.email, email))

    // 验证后从 KV 删除该 key（一次性使用）
    await kv.delete(key)

    return {
      success: true,
      message: '邮箱验证成功'
    }
  } catch (err: any) {
    if (err.statusCode) {
      throw err
    }
    console.error('Verify email error:', err?.message, err?.stack)
    throw createError({
      statusCode: 500,
      message: '服务器内部错误'
    })
  }
})
