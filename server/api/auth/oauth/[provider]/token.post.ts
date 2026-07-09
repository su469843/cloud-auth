import { users } from '../../../../drizzle/schema'
import { useDB } from '../../../../utils/db'
import { generateId } from '../../../../utils/crypto'
import { logLogin } from '../../../../utils/logger'
import { eq, and } from 'drizzle-orm'
import {
  getProviderConfig,
  exchangeCodeForToken,
  fetchUserInfo,
  type OAuthProvider
} from '../../../../utils/oauth-providers'

const VALID_PROVIDERS: OAuthProvider[] = ['github', 'google', 'apple', 'cloudflare', 'vercel']

/**
 * API 方式的 OAuth token 交换
 * 外部产品后端调用此端点，传入 provider + code，获取用户信息
 * POST /api/auth/oauth/:provider/token
 * Body: { code, redirect_uri }
 * Response: { user: { id, username, email, nickname, avatarUrl } }
 */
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

  const body = await readBody(event)
  const { code, redirect_uri } = body

  if (!code) {
    throw createError({
      statusCode: 400,
      message: '缺少 code 参数'
    })
  }

  const effectiveRedirectUri = redirect_uri || config.redirectUri

  // 交换授权码获取 access_token
  let accessToken: string
  try {
    accessToken = await exchangeCodeForToken(
      provider,
      code,
      effectiveRedirectUri,
      config.clientId,
      config.clientSecret
    )
  } catch (err: any) {
    throw createError({
      statusCode: 500,
      message: `获取 ${provider} 授权失败: ${err.message}`
    })
  }

  // 获取用户信息
  let userInfo
  try {
    userInfo = await fetchUserInfo(provider, accessToken)
  } catch (err: any) {
    throw createError({
      statusCode: 500,
      message: `获取 ${provider} 用户信息失败: ${err.message}`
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
        avatarUrl: userInfo.avatarUrl || emailUser[0].avatarUrl
      }).where(eq(users.id, emailUser[0].id))
      user = [emailUser[0]]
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
    user = [{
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
      role: 'user',
      createdAt: Date.now(),
      updatedAt: Date.now()
    }]
  }

  const foundUser = user[0]

  if (foundUser.status === 0) {
    await logLogin(event, { userId: foundUser.id, loginType: 'oauth', success: false })
    throw createError({
      statusCode: 403,
      message: '用户已被禁用'
    })
  }

  await logLogin(event, { userId: foundUser.id, loginType: 'oauth', success: true })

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