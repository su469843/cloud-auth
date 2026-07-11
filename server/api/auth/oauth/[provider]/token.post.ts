import { users } from '../../../../../drizzle/schema'
import { useDB } from '../../../../utils/db'
import { generateId } from '../../../../utils/crypto'
import { logLogin } from '../../../../utils/logger'
import { eq, and } from 'drizzle-orm'
import {
  getProviderConfig,
  exchangeCodeForToken,
  fetchUserInfo,
  type OAuthProvider,
  getAllProviderKeys
} from '../../../../utils/oauth-providers'

const ALL_PROVIDERS = getAllProviderKeys()

/**
 * API 方式的 OAuth token 交换
 * 外部产品后端调用此端点，传入 provider + code，获取用户信息
 * POST /api/auth/oauth/:provider/token
 * Body: { code, redirect_uri, api_key }
 * Response: { user: { id, username, email, nickname, avatarUrl } }
 *
 * 安全要求：调用方必须提供预共享的 api_key（通过环境变量 OAUTH_EXCHANGE_API_KEY 配置）。
 */
export default defineEventHandler(async (event) => {
  const provider = getRouterParam(event, 'provider') as OAuthProvider

  if (!ALL_PROVIDERS.includes(provider)) {
    throw createError({
      statusCode: 400,
      message: `不支持的第三方登录: ${provider}`
    })
  }

  // 调用方鉴权：必须提供预共享 api_key，防止端点被滥用为开放 token 代理
  // Cloudflare Workers 上 process.env 不包含自定义环境变量，须从 cloudflare.env 或 runtimeConfig 读取
  const expectedApiKey = (event.context.cloudflare?.env?.OAUTH_EXCHANGE_API_KEY
    || useRuntimeConfig(event).oauthExchangeApiKey
    || '') as string
  const body = await readBody(event)
  const { code, api_key } = body

  if (!expectedApiKey) {
    throw createError({
      statusCode: 503,
      message: 'Token 交换端点未配置，请联系管理员设置 OAUTH_EXCHANGE_API_KEY'
    })
  }
  if (!api_key || api_key !== expectedApiKey) {
    throw createError({
      statusCode: 401,
      message: '未授权调用'
    })
  }

  const providerConfig = await getProviderConfig(event, provider)
  if (!providerConfig.clientId || !providerConfig.clientSecret) {
    throw createError({
      statusCode: 500,
      message: `${provider} OAuth 未配置`
    })
  }

  if (!code) {
    throw createError({
      statusCode: 400,
      message: '缺少 code 参数'
    })
  }

  // 强制使用服务器登记的 redirect_uri，拒绝调用方传入任意值
  const effectiveRedirectUri = providerConfig.redirectUri

  // 交换授权码获取 access_token
  let accessToken: string
  try {
    accessToken = await exchangeCodeForToken(
      provider,
      code,
      effectiveRedirectUri,
      providerConfig.clientId,
      providerConfig.clientSecret
    )
  } catch (err: any) {
    console.error(`${provider} token exchange failed:`, err?.message)
    throw createError({
      statusCode: 500,
      message: `获取 ${provider} 授权失败，请稍后重试`
    })
  }

  // 获取用户信息
  let userInfo
  try {
    userInfo = await fetchUserInfo(provider, accessToken)
  } catch (err: any) {
    console.error(`${provider} fetch userinfo failed:`, err?.message)
    throw createError({
      statusCode: 500,
      message: `获取 ${provider} 用户信息失败，请稍后重试`
    })
  }

  const db = useDB(event)

  // 查找或创建用户
  let user = await db.select().from(users).where(
    and(eq(users.provider, provider), eq(users.providerId, userInfo.providerId))
  ).limit(1)

  if (user.length === 0 && userInfo.email) {
    const emailUser = await db.select().from(users).where(eq(users.email, userInfo.email)).limit(1)
    if (emailUser.length > 0) {
      await db.update(users).set({
        provider,
        providerId: userInfo.providerId,
        providerData: JSON.stringify(userInfo.rawData),
        avatarUrl: userInfo.avatarUrl || emailUser[0]!.avatarUrl
      }).where(eq(users.id, emailUser[0]!.id))
      // 更新后重新查询
      user = await db.select().from(users).where(eq(users.id, emailUser[0]!.id)).limit(1)
    }
  }

  if (user.length === 0) {
    const userId = generateId()
    await db.insert(users).values({
      id: userId,
      username: userInfo.username,
      passwordHash: '',
      email: userInfo.email,
      nickname: userInfo.nickname,
      avatarUrl: userInfo.avatarUrl,
      provider,
      providerId: userInfo.providerId,
      providerData: JSON.stringify(userInfo.rawData),
      status: 1,
      role: 'user'
    })
    user = await db.select().from(users).where(eq(users.id, userId)).limit(1)
  }

  const foundUser = user[0]!

  if (foundUser.status === 0) {
    logLogin(event, { userId: foundUser.id, loginType: 'oauth', success: false })
    throw createError({
      statusCode: 403,
      message: '用户已被禁用'
    })
  }

  logLogin(event, { userId: foundUser.id, loginType: 'oauth', success: true })

  return {
    success: true,
    user: {
      id: foundUser.id,
      username: foundUser.username,
      email: foundUser.email,
      nickname: foundUser.nickname,
      avatarUrl: foundUser.avatarUrl
    }
  }
})
