import { oauthTokens } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { token, client_id, client_secret } = body

  if (!token) {
    throw createError({
      statusCode: 400,
      message: '缺少 token 参数'
    })
  }

  const db = useDB(event)

  // 查找 token（可以是 access_token 或 refresh_token）
  const tokenResult = await db.select().from(oauthTokens).where(
    and(eq(oauthTokens.accessToken, token), eq(oauthTokens.clientId, client_id || ''))
  ).limit(1)

  // 如果不是 access_token，尝试查找 refresh_token
  let foundToken = tokenResult[0]

  if (!foundToken) {
    const refreshResult = await db.select().from(oauthTokens).where(
      and(eq(oauthTokens.refreshToken, token), eq(oauthTokens.clientId, client_id || ''))
    ).limit(1)
    foundToken = refreshResult[0]
  }

  if (!foundToken) {
    // 即使找不到 token，也返回成功（OAuth 2.0 规范）
    return { success: true }
  }

  // 撤销 token
  await db.update(oauthTokens).set({
    revoked: 1,
    updatedAt: Date.now()
  }).where(eq(oauthTokens.id, foundToken.id))

  return { success: true }
})