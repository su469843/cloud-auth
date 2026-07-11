import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { hashPassword, isPasswordTooLong } from '../../utils/crypto'
import { getSecurityPolicy, validatePasswordStrength } from '../../utils/security'
import { eq } from 'drizzle-orm'

// 恒定时间字符串比较，防止时序侧信道攻击
const constantTimeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false
  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return result === 0
}

interface ResetTokenEntry {
  userId: string
  token: string
}

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)
    const { email, token, newPassword } = body || {}

    if (!email || !token || !newPassword) {
      throw createError({
        statusCode: 400,
        message: '邮箱、重置码和新密码不能为空'
      })
    }

    const normalizedEmail = String(email).trim().toLowerCase()

    // 从 KV 读取重置码
    const kv = event.context.cloudflare?.env?.sso_kv
    if (!kv) {
      throw createError({
        statusCode: 500,
        message: '服务器内部错误'
      })
    }

    const raw = await kv.get(`reset_pwd:${normalizedEmail}`)
    if (!raw) {
      throw createError({
        statusCode: 400,
        message: '重置码无效或已过期，请重新申请'
      })
    }

    let entry: ResetTokenEntry
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed.userId !== 'string' || typeof parsed.token !== 'string') {
        throw new Error('invalid')
      }
      entry = parsed
    } catch {
      throw createError({
        statusCode: 400,
        message: '重置码无效或已过期，请重新申请'
      })
    }

    // 恒定时间比较 token，防时序攻击
    if (!constantTimeEqual(entry.token, String(token))) {
      throw createError({
        statusCode: 400,
        message: '重置码无效或已过期，请重新申请'
      })
    }

    // 密码长度上限校验，防止 DoS
    if (isPasswordTooLong(newPassword)) {
      throw createError({
        statusCode: 400,
        message: '密码长度超过限制'
      })
    }

    // 密码强度校验：根据安全策略配置的规则校验
    const policy = await getSecurityPolicy(event)
    const strengthCheck = validatePasswordStrength(newPassword, policy)
    if (!strengthCheck.valid) {
      throw createError({
        statusCode: 400,
        message: strengthCheck.message
      })
    }

    const db = useDB(event)

    // 生成新密码哈希并更新用户
    const newHash = await hashPassword(newPassword)
    await db.update(users)
      .set({ passwordHash: newHash, updatedAt: Date.now() })
      .where(eq(users.id, entry.userId))

    // 重置成功后删除 KV 中的 token，确保一次性使用
    await kv.delete(`reset_pwd:${normalizedEmail}`)

    return {
      success: true,
      message: '密码重置成功'
    }
  } catch (err: any) {
    if (err.statusCode) {
      throw err
    }
    console.error('Reset password error:', err?.message, err?.stack)
    throw createError({
      statusCode: 500,
      message: '服务器内部错误'
    })
  }
})
