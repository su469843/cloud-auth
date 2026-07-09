import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { id } = query

  if (!id) {
    throw createError({
      statusCode: 400,
      message: '缺少用户ID'
    })
  }

  const db = useDB(event)

  // 检查用户是否存在
  const existingUser = await db.select().from(users).where(eq(users.id, id as string)).limit(1)

  if (existingUser.length === 0) {
    throw createError({
      statusCode: 404,
      message: '用户不存在'
    })
  }

  // 删除用户
  await db.delete(users).where(eq(users.id, id as string))

  return {
    success: true,
    message: '用户删除成功'
  }
})