import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { hashPassword, generateId } from '../../utils/crypto'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { username, password, email, nickname, role, status } = body

  if (!username || !password) {
    throw createError({
      statusCode: 400,
      message: '用户名和密码不能为空'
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
    role: role || 'user'
  })

  return {
    success: true,
    message: '用户创建成功',
    user: {
      id: userId,
      username,
      email,
      nickname,
      role,
      status: status || '启用'
    }
  }
})