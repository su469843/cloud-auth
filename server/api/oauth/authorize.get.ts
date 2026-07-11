import { oauthClients, oauthCodes, users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateCode, generateToken } from '../../utils/crypto'
import { verifyToken } from '../../utils/jwt'
import { isSafeRedirect } from '../../utils/oauth-helpers'
import { eq, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { client_id, redirect_uri, state, scope, code_challenge, code_challenge_method } = query

  if (!client_id || !redirect_uri) {
    throw createError({
      statusCode: 400,
      message: '缺少必需参数：client_id 和 redirect_uri'
    })
  }

  const accessToken = getCookie(event, 'access_token')
  if (!accessToken) {
    const params = new URLSearchParams({
      redirect: '/oauth/authorize',
      client_id: String(client_id),
      redirect_uri: String(redirect_uri),
      state: String(state || ''),
      scope: String(scope || 'basic')
    })
    if (code_challenge) params.set('code_challenge', String(code_challenge))
    if (code_challenge_method) params.set('code_challenge_method', String(code_challenge_method))
    return sendRedirect(event, `/login?${params.toString()}`)
  }

  const payload = await verifyToken(event, accessToken)
  if (!payload) {
    deleteCookie(event, 'access_token', cookieOptions(event))
    const params = new URLSearchParams({
      redirect: '/oauth/authorize',
      client_id: String(client_id),
      redirect_uri: String(redirect_uri),
      state: String(state || ''),
      scope: String(scope || 'basic')
    })
    if (code_challenge) params.set('code_challenge', String(code_challenge))
    if (code_challenge_method) params.set('code_challenge_method', String(code_challenge_method))
    return sendRedirect(event, `/login?${params.toString()}`)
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

  const foundClient = client[0]!

  // 校验 redirect_uri：支持单回调地址和多回调地址
  const redirectUriStr = redirect_uri as string
  let redirectUrisValid = false
  if (foundClient.redirectUri === redirectUriStr) {
    redirectUrisValid = true
  } else if (foundClient.redirectUris) {
    try {
      const uris = JSON.parse(foundClient.redirectUris)
      if (Array.isArray(uris)) {
        redirectUrisValid = uris.includes(redirectUriStr)
      }
    } catch { /* JSON 解析失败，仅使用 redirectUri 进行校验 */ }
  }

  if (!redirectUrisValid) {
    throw createError({
      statusCode: 400,
      message: 'redirect_uri 不匹配'
    })
  }

  const user = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1)

  if (user.length === 0 || user[0]!.status === 0) {
    throw createError({
      statusCode: 403,
      message: '用户不存在或已被禁用'
    })
  }

  // 生成一次性 CSRF token 存入 KV，供 authorize.post 校验，防同意 CSRF
  const csrfToken = generateToken()
  const { sso_kv } = event.context.cloudflare?.env || {}
  if (sso_kv) {
    await sso_kv.put(`oauth:csrf:${csrfToken}`, String(payload.userId), { expirationTtl: 600 })
    // 存储 PKCE 参数到 KV，供 authorize.post 消费
    if (code_challenge) {
      await sso_kv.put(`oauth:pkce:${csrfToken}`, JSON.stringify({
        codeChallenge: String(code_challenge),
        codeChallengeMethod: String(code_challenge_method || 'S256')
      }), { expirationTtl: 600 })
    }
  }

  return {
    client: {
      name: foundClient.name,
      description: foundClient.description,
      homepage: foundClient.homepage
    },
    user: {
      username: user[0]!.username,
      nickname: user[0]!.nickname,
      email: user[0]!.email
    },
    scope: scope || foundClient.scope || 'basic',
    state: state || '',
    redirect_uri: redirect_uri as string,
    client_id: client_id as string,
    csrfToken
  }
})
