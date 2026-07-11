import { oauthClients, oauthCodes, oauthTokens } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { id } = query

  if (!id) {
    throw createError({
      statusCode: 400,
      message: '缺少应用ID'
    })
  }

  const db = useDB(event)

  // 检查应用是否存在
  const existingClient = await db.select().from(oauthClients).where(eq(oauthClients.id, id as string)).limit(1)

  if (existingClient.length === 0) {
    throw createError({
      statusCode: 404,
      message: '应用不存在'
    })
  }

  // 清理关联的授权码与 token，避免已删除应用的 token 仍可使用
  await db.delete(oauthCodes).where(eq(oauthCodes.clientId, existingClient[0]!.clientId))
  await db.update(oauthTokens)
    .set({ revoked: 1, updatedAt: Date.now() })
    .where(eq(oauthTokens.clientId, existingClient[0]!.clientId))

  // 删除应用
  await db.delete(oauthClients).where(eq(oauthClients.id, id as string))

  return {
    success: true,
    message: '应用删除成功'
  }
})
