import { oauthClients, oauthCodes, oauthTokens, users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateCode, generateToken, generateId } from '../../utils/crypto'
import { verifyToken } from '../../utils/jwt'
import { eq, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { client_id, redirect_uri, state, scope, approved } = body

  const accessToken = getCookie(event, 'access_token')
  if (!accessToken) {
    throw createError({
      statusCode: 401,
      message: '未登录'
    })
  }

  const payload = await verifyToken(event, accessToken)
  if (!payload) {
    throw createError({
      statusCode: 401,
      message: '登录状态已失效'
    })
  }

  const db = useDB(event)

  const client = await db.select().from(oauthClients).where(
    and(eq(oauthClients.clientId, client_id), eq(oauthClients.enabled, 1))
  ).limit(1)

  if (client.length === 0) {
    throw createError({
      statusCode: 400,
      message: '无效的 client_id'
    })
  }

  if (client[0].redirectUri !== redirect_uri) {
    throw createError({
      statusCode: 400,
      message: 'redirect_uri 不匹配'
    })
  }

  if (!approved) {
    const deniedUrl = `${redirect_uri}?error=access_denied&error_description=用户拒绝授权${state ? `&state=${state}` : ''}`
    return sendRedirect(event, deniedUrl)
  }

  const code = generateCode()
  const expiresAt = Date.now() + 5 * 60 * 1000

  await db.insert(oauthCodes).values({
    code,
    clientId: client_id,
    userId: payload.userId,
    redirectUri: redirect_uri,
    scope: scope || client[0].scope || 'basic',
    expiresAt,
    used: 0
  })

  const { sso_kv } = event.context.cloudflare?.env || {}
  if (sso_kv) {
    await sso_kv.put(`code:${code}`, JSON.stringify({
      userId: payload.userId,
      clientId: client_id,
      redirectUri: redirect_uri,
      scope: scope || client[0].scope || 'basic'
    }), { expirationTtl: 300 })
  }

  const callbackUrl = `${redirect_uri}?code=${code}${state ? `&state=${state}` : ''}`
  return sendRedirect(event, callbackUrl)
})