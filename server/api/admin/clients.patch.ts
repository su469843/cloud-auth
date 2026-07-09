import { oauthClients } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { id, name, description, redirectUri, homepage, scope, enabled } = body

  if (!id) {
    throw createError({
      statusCode: 400,
      message: '缺少应用ID'
    })
  }

  const db = useDB(event)

  // 检查应用是否存在
  const existingClient = await db.select().from(oauthClients).where(eq(oauthClients.id, id)).limit(1)

  if (existingClient.length === 0) {
    throw createError({
      statusCode: 404,
      message: '应用不存在'
    })
  }

  // 更新应用信息
  const updateData: Record<string, any> = {
    updatedAt: Date.now()
  }

  if (name) {
    updateData.name = name
  }

  if (description) {
    updateData.description = description
  }

  if (redirectUri) {
    updateData.redirectUri = redirectUri
  }

  if (homepage) {
    updateData.homepage = homepage
  }

  if (scope) {
    updateData.scope = scope
  }

  if (enabled) {
    updateData.enabled = enabled === '启用' ? 1 : 0
  }

  await db.update(oauthClients).set(updateData).where(eq(oauthClients.id, id))

  return {
    success: true,
    message: '应用更新成功'
  }
})