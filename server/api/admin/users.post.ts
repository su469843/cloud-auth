import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { hashPassword, generateId, isPasswordTooLong } from '../../utils/crypto'
import { eq } from 'drizzle-orm'

// role 白名单：防止任意角色字符串写入数据库破坏数据完整性
const VALID_ROLES = new Set(['admin', 'user'])

// 简单邮箱格式校验（与 register.post.ts 一致）
const isValidEmail = (email: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { username, password, email, nickname, role, status } = body

  if (!username || !password) {
    throw createError({
      statusCode: 400,
      message: '用户名和密码不能为空'
    })
  }

  // 密码长度上限校验：防止超长密码导致 PBKDF2 CPU 耗尽（DoS）
  if (isPasswordTooLong(password)) {
    throw createError({
      statusCode: 400,
      message: '请求参数无效'
    })
  }

  // role 白名单校验：仅允许 admin / user
  const finalRole = role || 'user'
  if (!VALID_ROLES.has(finalRole)) {
    throw createError({
      statusCode: 400,
      message: '角色值无效'
    })
  }

  // email 格式校验（如果提供）
  if (email && !isValidEmail(email)) {
    throw createError({
      statusCode: 400,
      message: '邮箱格式不正确'
    })
  }

  const db = useDB(event)

  // 检查用户名是否已存在
  const existingUser = await db.select().from(users).where(eq(users.username, username)).limit(1)

  if (existingUser.length > 0) {
    throw createError({
      statusCode: 409,
      message: '用户名已存在'
    })
  }

  // 创建用户
  const hashedPassword = await hashPassword(password)
  const userId = generateId()

  await db.insert(users).values({
    id: userId,
    username,
    passwordHash: hashedPassword,
    email: email || null,
    nickname: nickname || null,
    status: status === '启用' ? 1 : 0,
    role: finalRole
  })

  return {
    success: true,
    message: '用户创建成功',
    user: {
      id: userId,
      username,
      email,
      nickname,
      role: finalRole,
      status: status || '启用'
    }
  }
})