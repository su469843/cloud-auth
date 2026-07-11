import { users, oauthCodes, oauthTokens } from '../../../drizzle/schema'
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

  // 禁止删除自己（event.context.user 由 01.auth.ts 中间件设置）
  const currentUser = event.context.user
  if (currentUser && currentUser.userId === id) {
    throw createError({
      statusCode: 400,
      message: '不能删除当前登录的管理员账户'
    })
  }

  // 禁止删除最后一个管理员
  if (existingUser[0]!.role === 'admin') {
    const adminCount = await db.select({ id: users.id }).from(users).where(eq(users.role, 'admin'))
    if (adminCount.length <= 1) {
      throw createError({
        statusCode: 400,
        message: '系统至少需要保留一个管理员账户'
      })
    }
  }

  // 清理关联的授权码与 token，避免已删除用户的 token 仍可使用
  await db.delete(oauthCodes).where(eq(oauthCodes.userId, id as string))
  await db.update(oauthTokens)
    .set({ revoked: 1, updatedAt: Date.now() })
    .where(eq(oauthTokens.userId, id as string))

  // 删除用户
  await db.delete(users).where(eq(users.id, id as string))

  return {
    success: true,
    message: '用户删除成功'
  }
})
