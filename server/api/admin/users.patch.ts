import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { hashPassword } from '../../utils/crypto'
import { eq } from 'drizzle-orm'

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
    if (duplicateUser.length > 0 && duplicateUser[0].id !== id) {
      throw createError({
        statusCode: 409,
        message: '用户名已存在'
      })
    }
    updateData.username = username
  }

  if (password) {
    updateData.passwordHash = await hashPassword(password)
  }

  if (email) {
    updateData.email = email
  }

  if (nickname) {
    updateData.nickname = nickname
  }

  if (role) {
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