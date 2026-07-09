import { oauthClients, oauthCodes, oauthTokens, users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateToken, generateId } from '../../utils/crypto'
import { verifyPassword } from '../../utils/crypto'
import { logLogin } from '../../utils/logger'
import { eq, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { grant_type, code, client_id, client_secret, redirect_uri, refresh_token } = body

  if (!grant_type) {
    throw createError({
      statusCode: 400,
      message: '缺少 grant_type 参数'
    })
  }

  const db = useDB(event)

  // 验证 client
  const client = await db.select().from(oauthClients).where(
    and(eq(oauthClients.clientId, client_id), eq(oauthClients.enabled, 1))
  ).limit(1)

  if (client.length === 0) {
    throw createError({
      statusCode: 400,
      message: '无效的 client_id'
    })
  }

  const foundClient = client[0]

  // 验证 client_secret
  if (!client_secret || !(await verifyPassword(client_secret, foundClient.clientSecret))) {
    throw createError({
      statusCode: 401,
      message: 'client_secret 不正确'
    })
  }

  // 授权码模式
  if (grant_type === 'authorization_code') {
    if (!code || !redirect_uri) {
      throw createError({
        statusCode: 400,
        message: '缺少 code 或 redirect_uri 参数'
      })
    }

    // 验证 redirect_uri
    if (foundClient.redirectUri !== redirect_uri) {
      throw createError({
        statusCode: 400,
        message: 'redirect_uri 不匹配'
      })
    }

    // 验证授权码
    const codeResult = await db.select().from(oauthCodes).where(eq(oauthCodes.code, code)).limit(1)

    if (codeResult.length === 0) {
      throw createError({
        statusCode: 400,
        message: '无效的授权码'
      })
    }

    const foundCode = codeResult[0]

    // 检查授权码是否已使用
    if (foundCode.used === 1) {
      throw createError({
        statusCode: 400,
        message: '授权码已被使用'
      })
    }

    // 检查授权码是否过期
    if (foundCode.expiresAt < Date.now()) {
      throw createError({
        statusCode: 400,
        message: '授权码已过期'
      })
    }

    // 检查 client_id 是否匹配
    if (foundCode.clientId !== client_id) {
      throw createError({
        statusCode: 400,
        message: '授权码不属于该应用'
      })
    }

    // 获取用户信息
    const user = await db.select().from(users).where(eq(users.id, foundCode.userId)).limit(1)

    if (user.length === 0 || user[0].status === 0) {
      throw createError({
        statusCode: 403,
        message: '用户不存在或已被禁用'
      })
    }

    // 标记授权码已使用
    await db.update(oauthCodes).set({ used: 1 }).where(eq(oauthCodes.code, code))

    // 删除 KV 中的授权码
    const { sso_kv } = event.context.cloudflare?.env || {}
    if (sso_kv) {
      await sso_kv.delete(`code:${code}`)
    }

    // 生成 token
    const accessToken = generateToken()
    const refreshToken = generateToken()
    const expiresAt = Date.now() + 2 * 60 * 60 * 1000 // 2小时

    await db.insert(oauthTokens).values({
      id: generateId(),
      clientId: client_id,
      userId: foundCode.userId,
      accessToken,
      refreshToken,
      scope: foundCode.scope || 'basic',
      expiresAt,
      revoked: 0
    })

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: 7200,
      token_type: 'Bearer',
      scope: foundCode.scope || 'basic'
    }
  }

  // 刷新 token 模式
  if (grant_type === 'refresh_token') {
    if (!refresh_token) {
      throw createError({
        statusCode: 400,
        message: '缺少 refresh_token 参数'
      })
    }

    // 验证 refresh_token
    const tokenResult = await db.select().from(oauthTokens).where(
      and(eq(oauthTokens.refreshToken, refresh_token), eq(oauthTokens.clientId, client_id), eq(oauthTokens.revoked, 0))
    ).limit(1)

    if (tokenResult.length === 0) {
      throw createError({
        statusCode: 400,
        message: '无效的 refresh_token'
      })
    }

    const foundToken = tokenResult[0]

    // 检查用户状态
    const user = await db.select().from(users).where(eq(users.id, foundToken.userId)).limit(1)

    if (user.length === 0 || user[0].status === 0) {
      throw createError({
        statusCode: 403,
        message: '用户不存在或已被禁用'
      })
    }

    // 生成新的 token
    const newAccessToken = generateToken()
    const newRefreshToken = generateToken()
    const newExpiresAt = Date.now() + 2 * 60 * 60 * 1000

    // 更新 token
    await db.update(oauthTokens).set({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      expiresAt: newExpiresAt,
      updatedAt: Date.now()
    }).where(eq(oauthTokens.id, foundToken.id))

    return {
      access_token: newAccessToken,
      refresh_token: newRefreshToken,
      expires_in: 7200,
      token_type: 'Bearer',
      scope: foundToken.scope || 'basic'
    }
  }

  // 密码模式（Resource Owner Password Credentials）
  // 外部产品后端发送用户账号密码，SSO 后端验证后返回 token 和公开用户信息
  if (grant_type === 'password') {
    const { username, password, scope } = body

    if (!username || !password) {
      throw createError({
        statusCode: 400,
        message: '缺少 username 或 password 参数'
      })
    }

    // 查找用户
    const user = await db.select().from(users).where(eq(users.username, username)).limit(1)

    if (user.length === 0) {
      await logLogin(event, { loginType: 'password', success: false })
      throw createError({
        statusCode: 401,
        message: '用户名或密码错误'
      })
    }

    const foundUser = user[0]

    if (foundUser.status === 0) {
      await logLogin(event, { userId: foundUser.id, loginType: 'password', success: false })
      throw createError({
        statusCode: 403,
        message: '用户已被禁用'
      })
    }

    // 验证密码
    const isValid = await verifyPassword(password, foundUser.passwordHash)
    if (!isValid) {
      await logLogin(event, { userId: foundUser.id, loginType: 'password', success: false })
      throw createError({
        statusCode: 401,
        message: '用户名或密码错误'
      })
    }

    // 生成 token
    const accessToken = generateToken()
    const refreshToken = generateToken()
    const expiresAt = Date.now() + 2 * 60 * 60 * 1000
    const effectiveScope = scope || 'basic'

    await db.insert(oauthTokens).values({
      id: generateId(),
      clientId: client_id,
      userId: foundUser.id,
      accessToken,
      refreshToken,
      scope: effectiveScope,
      expiresAt,
      revoked: 0
    })

    await logLogin(event, { userId: foundUser.id, loginType: 'password', success: true })

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: 7200,
      token_type: 'Bearer',
      scope: effectiveScope,
      user: {
        id: foundUser.id,
        username: foundUser.username,
        email: effectiveScope.includes('email') ? foundUser.email : undefined,
        nickname: foundUser.nickname,
        avatarUrl: foundUser.avatarUrl
      }
    }
  }

  throw createError({
    statusCode: 400,
    message: '不支持的 grant_type'
  })
})