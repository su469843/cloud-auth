import { oauthClients, oauthCodes, users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateCode } from '../../utils/crypto'
import { verifyToken } from '../../utils/jwt'
import { eq, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { client_id, redirect_uri, state, scope } = query

  if (!client_id || !redirect_uri) {
    throw createError({
      statusCode: 400,
      message: '缺少必需参数：client_id 和 redirect_uri'
    })
  }

  const accessToken = getCookie(event, 'access_token')
  if (!accessToken) {
    const loginUrl = `/login?redirect=/oauth/authorize&client_id=${client_id}&redirect_uri=${encodeURIComponent(redirect_uri as string)}&state=${state || ''}&scope=${scope || 'basic'}`
    return sendRedirect(event, loginUrl)
  }

  const payload = await verifyToken(event, accessToken)
  if (!payload) {
    deleteCookie(event, 'access_token', { path: '/', secure: true, sameSite: 'lax' })
    const loginUrl = `/login?redirect=/oauth/authorize&client_id=${client_id}&redirect_uri=${encodeURIComponent(redirect_uri as string)}&state=${state || ''}&scope=${scope || 'basic'}`
    return sendRedirect(event, loginUrl)
  }

  const db = useDB(event)

  const client = await db.select().from(oauthClients).where(
    and(eq(oauthClients.clientId, client_id as string), eq(oauthClients.enabled, 1))
  ).limit(1)

  if (client.length === 0) {
    throw createError({
      statusCode: 400,
      message: '无效的 client_id'
    })
  }

  const foundClient = client[0]

  if (foundClient.redirectUri !== redirect_uri) {
    throw createError({
      statusCode: 400,
      message: 'redirect_uri 不匹配'
    })
  }

  const user = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1)

  if (user.length === 0 || user[0].status === 0) {
    throw createError({
      statusCode: 403,
      message: '用户不存在或已被禁用'
    })
  }

  return {
    client: {
      name: foundClient.name,
      description: foundClient.description,
      homepage: foundClient.homepage
    },
    user: {
      username: user[0].username,
      nickname: user[0].nickname,
      email: user[0].email
    },
    scope: scope || foundClient.scope || 'basic',
    state: state || '',
    redirect_uri: redirect_uri as string,
    client_id: client_id as string
  }
})