import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { hashPassword, isPasswordTooLong } from '../../utils/crypto'
import { eq } from 'drizzle-orm'

// role 白名单：与 users.post.ts 保持一致
const VALID_ROLES = new Set(['admin', 'user'])

// 邮箱格式校验（与 users.post.ts 保持一致）
const isValidEmail = (email: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { id, username, password, email, nickname, role, status } = body

  if (!id) {
    throw createError({
      statusCode: 400,
      message: '缺少用户ID'
    })
  }

  const db = useDB(event)

  // 检查用户是否存在
  const existingUser = await db.select().from(users).where(eq(users.id, id)).limit(1)

  if (existingUser.length === 0) {
    throw createError({
      statusCode: 404,
      message: '用户不存在'
    })
  }

  // 更新用户信息
  const updateData: Record<string, any> = {
    updatedAt: Date.now()
  }

  if (username) {
    // 检查新用户名是否已被其他用户使用
    const duplicateUser = await db.select().from(users).where(eq(users.username, username)).limit(1)
    if (duplicateUser.length > 0 && duplicateUser[0]!.id !== id) {
      throw createError({
        statusCode: 409,
        message: '用户名已存在'
      })
    }
    updateData.username = username
  }

  if (password) {
    // 密码长度上限校验：防止超长密码导致 PBKDF2 CPU 耗尽（DoS）
    if (isPasswordTooLong(password)) {
      throw createError({
        statusCode: 400,
        message: '请求参数无效'
      })
    }
    updateData.passwordHash = await hashPassword(password)
  }

  if (email) {
    // 邮箱格式校验
    if (!isValidEmail(email)) {
      throw createError({
        statusCode: 400,
        message: '邮箱格式不正确'
      })
    }
    updateData.email = email
  }

  if (nickname) {
    updateData.nickname = nickname
  }

  if (role) {
    // role 白名单校验：仅允许 admin / user
    if (!VALID_ROLES.has(role)) {
      throw createError({
        statusCode: 400,
        message: '角色值无效'
      })
    }
    updateData.role = role
  }

  if (status) {
    updateData.status = status === '启用' ? 1 : 0
  }

  await db.update(users).set(updateData).where(eq(users.id, id))

  return {
    success: true,
    message: '用户更新成功'
  }
})