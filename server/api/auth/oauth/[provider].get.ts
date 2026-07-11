import { getAuthUrl, getProviderConfig, type OAuthProvider, getAllProviderKeys } from '../../../utils/oauth-providers'
import { generateToken } from '../../../utils/crypto'
import { isSafeRedirect } from '../../../utils/oauth-helpers'

const ALL_PROVIDERS = getAllProviderKeys()

export default defineEventHandler(async (event) => {
  const provider = getRouterParam(event, 'provider') as OAuthProvider

  if (!ALL_PROVIDERS.includes(provider)) {
    throw createError({
      statusCode: 400,
      message: `不支持的第三方登录: ${provider}`
    })
  }

  const config = await getProviderConfig(event, provider)
  if (!config.clientId || !config.clientSecret) {
    throw createError({
      statusCode: 500,
      message: `${provider} OAuth 未配置`
    })
  }

  // KV 必须存在（fail-closed），否则 state 无法校验，CSRF 防护失效
  const { sso_kv } = event.context.cloudflare?.env || {}
  if (!sso_kv) {
    throw createError({
      statusCode: 500,
      message: 'KV 未配置，无法完成 OAuth 登录'
    })
  }

  // 生成 state 参数防止 CSRF，存储在 KV 中
  const state = generateToken()
  await sso_kv.put(`oauth:state:${state}`, provider, { expirationTtl: 600 })

  // 获取查询参数中的 redirect，用于 OAuth 完成后的跳转。
  // 仅允许相对路径，防开放重定向。
  const query = getQuery(event)
  const rawReturnTo = query.redirect as string || '/admin'
  const returnTo = isSafeRedirect(rawReturnTo) ? rawReturnTo : '/admin'

  // 将 returnTo 也存入 KV
  await sso_kv.put(`oauth:return:${state}`, returnTo, { expirationTtl: 600 })

  const authUrl = getAuthUrl(provider, state, undefined, config.redirectUri, config.clientId)

  return sendRedirect(event, authUrl)
})
