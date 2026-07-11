import { oauthClients, oauthCodes, oauthTokens, users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateCode, generateToken, generateId } from '../../utils/crypto'
import { verifyToken } from '../../utils/jwt'
import { resolveScope } from '../../utils/oauth-helpers'
import { eq, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { client_id, redirect_uri, state, scope, approved, csrfToken } = body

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

  // 校验 CSRF token，防止同意端点被 CSRF 攻击
  const { sso_kv } = event.context.cloudflare?.env || {}
  if (!sso_kv) {
    throw createError({
      statusCode: 500,
      message: 'KV 未配置，无法完成授权'
    })
  }
  if (!csrfToken) {
    throw createError({
      statusCode: 400,
      message: '缺少 CSRF token'
    })
  }
  const csrfUserId = await sso_kv.get(`oauth:csrf:${csrfToken}`)
  if (!csrfUserId || csrfUserId !== String(payload.userId)) {
    throw createError({
      statusCode: 403,
      message: 'CSRF 校验失败'
    })
  }
  // CSRF token 一次性消费
  await sso_kv.delete(`oauth:csrf:${csrfToken}`)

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

  if (client[0]!.redirectUri !== redirect_uri) {
    // 检查多回调地址
    let redirectUrisValid = false
    if (client[0]!.redirectUris) {
      try {
        const uris = JSON.parse(client[0]!.redirectUris)
        if (Array.isArray(uris)) {
          redirectUrisValid = uris.includes(redirect_uri)
        }
      } catch { /* JSON 解析失败 */ }
    }
    if (!redirectUrisValid) {
      throw createError({
        statusCode: 400,
        message: 'redirect_uri 不匹配'
      })
    }
  }

  // 拒绝授权：编码 state 后拼接，避免参数注入
  if (!approved) {
    const params = new URLSearchParams({
      error: 'access_denied',
      error_description: '用户拒绝授权'
    })
    if (state) params.set('state', String(state))
    const deniedUrl = `${redirect_uri}?${params.toString()}`
    // 返回 JSON 跳转 URL，前端用 window.location 跳转（回调地址通常跨域，$fetch 无法跟随 302）
    return { redirectUrl: deniedUrl }
  }

  // 校验并解析 scope：请求 scope 必须是 client 登记 scope 的子集
  const effectiveScope = resolveScope(scope, client[0]!.scope, 'basic')

  const code = generateCode()
  const expiresAt = Date.now() + 5 * 60 * 1000

  // 从 KV 读取 PKCE 参数
  let codeChallenge: string | null = null
  let codeChallengeMethod: string | null = null
  const pkceData = await sso_kv.get(`oauth:pkce:${csrfToken}`)
  if (pkceData) {
    try {
      const pkce = JSON.parse(pkceData)
      if (pkce.codeChallenge) {
        codeChallenge = pkce.codeChallenge
        codeChallengeMethod = pkce.codeChallengeMethod || 'S256'
      }
    } catch { /* 忽略无效的 PKCE 数据 */ }
    // 消费 PKCE 数据
    await sso_kv.delete(`oauth:pkce:${csrfToken}`)
  }

  await db.insert(oauthCodes).values({
    code,
    clientId: client_id,
    userId: payload.userId,
    redirectUri: redirect_uri,
    scope: effectiveScope,
    codeChallenge,
    codeChallengeMethod,
    expiresAt,
    used: 0
  })

  // 构建回调 URL，统一编码参数
  const params = new URLSearchParams({ code })
  if (state) params.set('state', String(state))
  const callbackUrl = `${redirect_uri}?${params.toString()}`
  // 返回 JSON 跳转 URL，前端用 window.location 跳转（回调地址通常跨域，$fetch 无法跟随 302）
  return { redirectUrl: callbackUrl }
})
