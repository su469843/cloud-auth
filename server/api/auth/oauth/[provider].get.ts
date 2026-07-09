import { getAuthUrl, getProviderConfig, type OAuthProvider } from '../../../utils/oauth-providers'
import { generateToken } from '../../../utils/crypto'

const VALID_PROVIDERS: OAuthProvider[] = ['github', 'google', 'apple', 'cloudflare', 'vercel']

export default defineEventHandler(async (event) => {
  const provider = getRouterParam(event, 'provider') as OAuthProvider

  if (!VALID_PROVIDERS.includes(provider)) {
    throw createError({
      statusCode: 400,
      message: `不支持的第三方登录: ${provider}`
    })
  }

  const config = getProviderConfig(event, provider)
  if (!config.clientId || !config.clientSecret) {
    throw createError({
      statusCode: 500,
      message: `${provider} OAuth 未配置`
    })
  }

  // 生成 state 参数防止 CSRF，存储在 KV 中
  const state = generateToken()
  const { sso_kv } = event.context.cloudflare?.env || {}
  if (sso_kv) {
    await sso_kv.put(`oauth:state:${state}`, provider, { expirationTtl: 600 })
  }

  // 获取查询参数中的 redirect，用于 OAuth 完成后的跳转
  const query = getQuery(event)
  const returnTo = query.redirect as string || '/admin'

  // 将 returnTo 也存入 KV
  if (sso_kv) {
    await sso_kv.put(`oauth:return:${state}`, returnTo, { expirationTtl: 600 })
  }

  const authUrl = getAuthUrl(provider, state)
  const fullUrl = `${authUrl}&client_id=${encodeURIComponent(config.clientId)}&redirect_uri=${encodeURIComponent(config.redirectUri)}`

  return sendRedirect(event, fullUrl)
})