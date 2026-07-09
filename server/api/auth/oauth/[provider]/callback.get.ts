import { users } from '../../../../drizzle/schema'
import { useDB } from '../../../../utils/db'
import { generateAccessToken, generateRefreshToken } from '../../../../utils/jwt'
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

  const query = getQuery(event)
  const { code, state, error: oauthError } = query

  if (oauthError) {
    throw createError({
      statusCode: 400,
      message: `OAuth 授权失败: ${oauthError}`
    })
  }

  if (!code || !state) {
    throw createError({
      statusCode: 400,
      message: '缺少 code 或 state 参数'
    })
  }

  // 验证 state
  const { sso_kv } = event.context.cloudflare?.env || {}
  if (sso_kv) {
    const savedProvider = await sso_kv.get(`oauth:state:${state}`)
    if (!savedProvider || savedProvider !== provider) {
      throw createError({
        statusCode: 400,
        message: 'OAuth state 验证失败'
      })
    }
    await sso_kv.delete(`oauth:state:${state}`)
  }

  // 获取 returnTo 地址
  let returnTo = '/admin'
  if (sso_kv) {
    const savedReturn = await sso_kv.get(`oauth:return:${state}`)
    if (savedReturn) {
      returnTo = savedReturn
      await sso_kv.delete(`oauth:return:${state}`)
    }
  }

  // 交换授权码获取 access_token
  let accessToken: string
  try {
    accessToken = await exchangeCodeForToken(
      provider,
      code as string,
      config.redirectUri,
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

  // 查找是否已存在该 provider 的用户
  let user = await db.select().from(users).where(
    and(eq(users.provider, provider), eq(users.providerId, userInfo.providerId))
  ).limit(1)

  if (user.length === 0) {
    // 检查是否已存在同邮箱用户（可以关联已有账号）
    if (userInfo.email) {
      const emailUser = await db.select().from(users).where(eq(users.email, userInfo.email)).limit(1)
      if (emailUser.length > 0) {
        // 关联已有账号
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
      // 创建新用户
      const userId = generateId()
      await db.insert(users).values({
        id: userId,
        username: userInfo.username,
        passwordHash: '', // 第三方登录无密码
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
  }

  const foundUser = user[0]

  // 检查用户状态
  if (foundUser.status === 0) {
    await logLogin(event, { userId: foundUser.id, loginType: 'oauth', success: false })
    throw createError({
      statusCode: 403,
      message: '用户已被禁用'
    })
  }

  // 生成 JWT token
  const jwtPayload = {
    userId: foundUser.id,
    username: foundUser.username,
    role: foundUser.role || 'user'
  }

  const accessJwt = await generateAccessToken(event, jwtPayload)
  const refreshJwt = await generateRefreshToken(event, jwtPayload)

  // 设置 cookie
  setCookie(event, 'access_token', accessJwt, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 7200
  })

  setCookie(event, 'refresh_token', refreshJwt, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 2592000
  })

  // 记录登录日志
  await logLogin(event, { userId: foundUser.id, loginType: 'oauth', success: true })

  return sendRedirect(event, returnTo)
})