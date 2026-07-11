import { users } from '../../../../../drizzle/schema'
import { useDB } from '../../../../utils/db'
import { generateAccessToken, generateRefreshToken } from '../../../../utils/jwt'
import { generateId } from '../../../../utils/crypto'
import { logLogin } from '../../../../utils/logger'
import { isSafeRedirect } from '../../../../utils/oauth-helpers'
import { cookieOptions } from '../../../../utils/cookies'
import { eq, and } from 'drizzle-orm'
import {
  getProviderConfig,
  exchangeCodeForToken,
  fetchUserInfo,
  type OAuthProvider,
  getAllProviderKeys
} from '../../../../utils/oauth-providers'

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

  const query = getQuery(event)
  const { code, state, error: oauthError } = query
  if (oauthError) {
    // 清洗 oauthError：仅允许 OAuth 2.0 规范定义的 ASCII 错误码字符
    // 防止查询参数中的恶意字符串被反射到错误消息后被渲染为 HTML/XSS
    const sanitizedError = String(oauthError).replace(/[^a-zA-Z0-9_\-. ]/g, '').slice(0, 100)
    throw createError({
      statusCode: 400,
      message: `OAuth 授权失败: ${sanitizedError || 'unknown_error'}`
    })
  }

  if (!code || !state) {
    throw createError({
      statusCode: 400,
      message: '缺少 code 或 state 参数'
    })
  }

  // KV 必须存在（fail-closed），否则 state 校验被跳过，CSRF 防护失效
  const { sso_kv } = event.context.cloudflare?.env || {}
  if (!sso_kv) {
    throw createError({
      statusCode: 500,
      message: 'KV 未配置，无法完成 OAuth 登录'
    })
  }

  // 验证 state（CSRF 防护）
  const savedProvider = await sso_kv.get(`oauth:state:${state}`)
  if (!savedProvider || savedProvider !== provider) {
    throw createError({
      statusCode: 400,
      message: 'OAuth state 验证失败'
    })
  }
  await sso_kv.delete(`oauth:state:${state}`)

  // 获取 returnTo 地址（仅允许相对路径，防开放重定向）
  let returnTo = '/admin'
  const savedReturn = await sso_kv.get(`oauth:return:${state}`)
  if (savedReturn) {
    returnTo = isSafeRedirect(savedReturn) ? savedReturn : '/admin'
    await sso_kv.delete(`oauth:return:${state}`)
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
    // 对外返回通用错误，详细信息仅写日志，避免信息泄露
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
          avatarUrl: userInfo.avatarUrl || emailUser[0]!.avatarUrl
        }).where(eq(users.id, emailUser[0]!.id))
        // 更新后重新查询，确保使用最新数据
        const refreshed = await db.select().from(users).where(eq(users.id, emailUser[0]!.id)).limit(1)
        user = refreshed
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
      user = await db.select().from(users).where(eq(users.id, userId)).limit(1)
    }
  }

  const foundUser = user[0]!

  // 检查用户状态
  if (foundUser.status === 0) {
    logLogin(event, { userId: foundUser.id, loginType: 'oauth', success: false })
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

  const [accessJwt, refreshJwt] = await Promise.all([
    generateAccessToken(event, jwtPayload),
    generateRefreshToken(event, jwtPayload)
  ])

  // 设置 cookie（统一使用 cookieOptions）
  setCookie(event, 'access_token', accessJwt, cookieOptions(event, 7200))

  setCookie(event, 'refresh_token', refreshJwt, cookieOptions(event, 2592000))

  // 记录登录日志（fire-and-forget）
  logLogin(event, { userId: foundUser.id, loginType: 'oauth', success: true })

  return sendRedirect(event, returnTo)
})
