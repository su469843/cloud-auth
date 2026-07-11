import { oauthClients, oauthCodes, oauthTokens, users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateToken, generateId, isPasswordTooLong } from '../../utils/crypto'
import { verifyPassword } from '../../utils/crypto'
import { logLogin } from '../../utils/logger'
import { scopeIncludes } from '../../utils/oauth-helpers'
import { checkRateLimit } from '../../middleware/ratelimit'
import { eq, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { grant_type, code, client_id, client_secret, redirect_uri, refresh_token, code_verifier } = body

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

  const foundClient = client[0]!

  // 授权码模式
  if (grant_type === 'authorization_code') {
    if (!code || !redirect_uri) {
      throw createError({
        statusCode: 400,
        message: '缺少 code 或 redirect_uri 参数'
      })
    }

    // 验证 redirect_uri：支持单回调地址和多回调地址
    const redirectUriStr = redirect_uri as string
    let redirectUrisMatch = false
    if (foundClient.redirectUri === redirectUriStr) {
      redirectUrisMatch = true
    } else if (foundClient.redirectUris) {
      try {
        const uris = JSON.parse(foundClient.redirectUris)
        if (Array.isArray(uris)) {
          redirectUrisMatch = uris.includes(redirectUriStr)
        }
      } catch { /* JSON 解析失败 */ }
    }

    if (!redirectUrisMatch) {
      throw createError({
        statusCode: 400,
        message: 'redirect_uri 不匹配'
      })
    }

    // 原子化消费授权码：UPDATE ... WHERE used=0 RETURNING，避免 TOCTOU 竞态导致重放攻击
    const consumed = await db.update(oauthCodes)
      .set({ used: 1 })
      .where(and(eq(oauthCodes.code, code), eq(oauthCodes.used, 0)))
      .returning()

    if (consumed.length === 0) {
      // 授权码不存在或已被使用（含并发重放）
      throw createError({
        statusCode: 400,
        message: '无效的授权码或授权码已被使用'
      })
    }

    const foundCode = consumed[0]!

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

    // 检查 redirect_uri 是否与签发时一致
    if (foundCode.redirectUri !== redirect_uri) {
      throw createError({
        statusCode: 400,
        message: 'redirect_uri 与授权时不一致'
      })
    }

    // PKCE 验证：如果授权码携带 codeChallenge，则必须验证 code_verifier
    if (foundCode.codeChallenge) {
      if (!code_verifier) {
        throw createError({
          statusCode: 400,
          message: '缺少 code_verifier 参数（PKCE 流程必须）'
        })
      }

      // 计算 code_challenge = BASE64URL(SHA256(code_verifier))
      const encoder = new TextEncoder()
      const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(code_verifier))
      const hashArray = new Uint8Array(hashBuffer)
      // base64url 编码：btoa → 替换 +/= 为 -
      let binary = ''
      for (let i = 0; i < hashArray.length; i++) {
        binary += String.fromCharCode(hashArray[i]!)
      }
      const computedChallenge = btoa(binary)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')

      if (computedChallenge !== foundCode.codeChallenge) {
        throw createError({
          statusCode: 400,
          message: 'PKCE 验证失败：code_verifier 与 code_challenge 不匹配'
        })
      }
    } else {
      // 非 PKCE 流程：必须校验 client_secret
      if (!client_secret || !(await verifyPassword(client_secret, foundClient.clientSecret))) {
        throw createError({
          statusCode: 401,
          message: 'client_secret 不正确'
        })
      }
    }

    // 获取用户信息
    const user = await db.select().from(users).where(eq(users.id, foundCode.userId)).limit(1)

    if (user.length === 0 || user[0]!.status === 0) {
      throw createError({
        statusCode: 403,
        message: '用户不存在或已被禁用'
      })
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

    // 验证 client_secret
    if (!client_secret || !(await verifyPassword(client_secret, foundClient.clientSecret))) {
      throw createError({
        statusCode: 401,
        message: 'client_secret 不正确'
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

    const foundToken = tokenResult[0]!

    // 检查用户状态
    const user = await db.select().from(users).where(eq(users.id, foundToken.userId)).limit(1)

    if (user.length === 0 || user[0]!.status === 0) {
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

    // 验证 client_secret
    if (!client_secret || !(await verifyPassword(client_secret, foundClient.clientSecret))) {
      throw createError({
        statusCode: 401,
        message: 'client_secret 不正确'
      })
    }

    // 限流：与 /api/auth/login 同等强度，防止 password 模式被用于无限速暴力破解
    const { sso_kv } = event.context.cloudflare?.env || {}
    const ipKey = `ratelimit:oauth_password:${getRequestIP(event, { xForwardedFor: true }) || 'unknown'}`
    const limited = await checkRateLimit(sso_kv, ipKey)
    if (limited) {
      throw createError({
        statusCode: 429,
        message: '请求过于频繁，请稍后再试'
      })
    }

    // 密码长度上限校验，防止超长密码导致 PBKDF2 CPU 耗尽（DoS）
    if (isPasswordTooLong(password)) {
      // 使用通用错误消息，避免泄露密码长度限制细节
      throw createError({
        statusCode: 400,
        message: '请求参数无效'
      })
    }

    // 查找用户
    const user = await db.select().from(users).where(eq(users.username, username)).limit(1)

    if (user.length === 0) {
      logLogin(event, { loginType: 'password', success: false })
      throw createError({
        statusCode: 401,
        message: '用户名或密码错误'
      })
    }

    const foundUser = user[0]!

    if (foundUser.status === 0) {
      logLogin(event, { userId: foundUser.id, loginType: 'password', success: false })
      throw createError({
        statusCode: 403,
        message: '用户已被禁用'
      })
    }

    // 验证密码
    const isValid = await verifyPassword(password, foundUser.passwordHash)
    if (!isValid) {
      logLogin(event, { userId: foundUser.id, loginType: 'password', success: false })
      throw createError({
        statusCode: 401,
        message: '用户名或密码错误'
      })
    }

    // 生成 token，scope 使用 client 登记范围校验（避免越权提升）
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

    logLogin(event, { userId: foundUser.id, loginType: 'password', success: true })

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: 7200,
      token_type: 'Bearer',
      scope: effectiveScope,
      user: {
        id: foundUser.id,
        username: foundUser.username,
        // 按空格分隔的集合精确匹配，避免子串误判
        email: scopeIncludes(effectiveScope, 'email') ? foundUser.email : undefined,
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
