import { oauthClients } from '../../../../drizzle/schema'
import { useDB } from '../../../utils/db'
import { eq } from 'drizzle-orm'

// 脱敏 clientSecret：只保留前4后4位
function maskSecret(secret: string | null | undefined): string {
  if (!secret || secret.length <= 8) return '****'
  return secret.slice(0, 4) + '****' + secret.slice(-4)
}

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, message: '缺少应用ID' })
  }

  const db = useDB(event)

  const rows = await db.select().from(oauthClients).where(eq(oauthClients.id, id)).limit(1)
  if (rows.length === 0) {
    throw createError({ statusCode: 404, message: '应用不存在' })
  }

  const client = rows[0]!

  // 计算端点信息
  const host = getRequestHost(event, { xForwardedHost: true })
  const protocol = host.startsWith('localhost') || host.includes(':') ? 'http' : 'https'
  const domain = `${protocol}://${host}`

  const endpoints = {
    jwksEndpoint: `${domain}/oidc/.well-known/jwks.json`,
    authEndpoint: `${domain}/oidc/auth`,
    tokenEndpoint: `${domain}/oidc/token`,
    issuer: `${domain}/oidc`,
    userinfoEndpoint: `${domain}/oidc/me`,
    discoveryEndpoint: `${domain}/oidc/.well-known/openid-configuration`,
    logoutEndpoint: `${domain}/oidc/session/end`
  }

  // 解析 authMethodConfig JSON
  let authMethodConfigParsed = null
  if (client.authMethodConfig) {
    try { authMethodConfigParsed = JSON.parse(client.authMethodConfig) } catch { /* ignore */ }
  }

  return {
    ...client,
    clientSecret: maskSecret(client.clientSecret),
    authMethodConfig: authMethodConfigParsed,
    endpoints
  }
})