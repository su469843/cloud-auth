import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { verifyPassword, isPasswordTooLong, constantTimeEqual } from '../../utils/crypto'
import { generateAccessToken, generateRefreshToken } from '../../utils/jwt'
import { verifyTurnstile } from '../../utils/turnstile'
import { cookieOptions } from '../../utils/cookies'
import { logLogin } from '../../utils/logger'
import { checkLoginLockout, recordLoginFailure, clearLoginFailures, getSecurityPolicy } from '../../utils/security'
import { createSession } from '../../utils/session'
import { triggerEvent } from '../../utils/events'
import { eq } from 'drizzle-orm'

// 预生成的假哈希，用于用户不存在时执行一次等量 PBKDF2 计算，消除时序差异（防用户枚举）
const FAKE_HASH = 'pbkdf2_sha256$600000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)

    // 手机号验证码登录
    if (body.phone && body.code) {
      const { phone, code, turnstileToken } = body

      const turnstileOk = await verifyTurnstile(event, turnstileToken)
      if (!turnstileOk) {
        throw createError({ statusCode: 400, message: '人机验证失败，请重试' })
      }

      if (!/^1[3-9]\d{9}$/.test(String(phone))) {
        throw createError({ statusCode: 400, message: '手机号格式不正确' })
      }

      const { sso_kv } = event.context.cloudflare?.env || {}
      if (!sso_kv) {
        throw createError({ statusCode: 500, message: '服务不可用' })
      }

      const savedCode = await sso_kv.get(`phone_code:${phone}`)
      if (!savedCode) {
        throw createError({ statusCode: 400, message: '验证码已过期，请重新获取' })
      }

      // 恒定时间比较，防时序攻击
      if (!constantTimeEqual(String(code), savedCode)) {
        throw createError({ statusCode: 400, message: '验证码错误' })
      }

      // 一次性使用，验证后立即删除
      await sso_kv.delete(`phone_code:${phone}`)

      const db = useDB(event)
      const user = await db.select().from(users).where(eq(users.phone, String(phone))).limit(1)

      if (user.length === 0) {
        throw createError({ statusCode: 401, message: '该手机号未注册' })
      }

      const foundUser = user[0]!

      if (foundUser.status === 0) {
        logLogin(event, { userId: foundUser.id, loginType: 'phone', success: false })
        throw createError({ statusCode: 403, message: '用户已被禁用' })
      }

      const jwtPayload = {
        userId: foundUser.id,
        username: foundUser.username,
        role: foundUser.role || 'user'
      }
      const [accessToken, refreshToken] = await Promise.all([
        generateAccessToken(event, jwtPayload),
        generateRefreshToken(event, jwtPayload)
      ])

      logLogin(event, { userId: foundUser.id, loginType: 'phone', success: true })

      setCookie(event, 'access_token', accessToken, cookieOptions(event, 7200))
      setCookie(event, 'refresh_token', refreshToken, cookieOptions(event, 2592000))

      const securityPolicy = await getSecurityPolicy(event)
      const sessionId = await createSession(event, foundUser.id, foundUser.username, foundUser.role || 'user')
      const sessionMaxAge = securityPolicy.sessionTimeout || 7200
      setCookie(event, 'session_id', sessionId, cookieOptions(event, sessionMaxAge))

      triggerEvent(event, 'user.login', foundUser.id, {
        username: foundUser.username,
        email: foundUser.email,
        role: foundUser.role
      }).catch(err => console.error('triggerEvent(user.login) error:', err?.message || err))

      return {
        success: true,
        user: {
          id: foundUser.id,
          username: foundUser.username,
          email: foundUser.email,
          nickname: foundUser.nickname,
          role: foundUser.role
        }
      }
    }

    // 账号密码登录
    const { username, password, turnstileToken } = body || {}

    if (!username || !password) {
      throw createError({
        statusCode: 400,
        message: '用户名和密码不能为空'
      })
    }

    // 校验 Turnstile token（前端已渲染 widget，此处强制校验）
    const turnstileOk = await verifyTurnstile(event, turnstileToken)
    if (!turnstileOk) {
      throw createError({
        statusCode: 400,
        message: '人机验证失败，请重试'
      })
    }

    // 密码长度上限校验，防止 DoS
    if (isPasswordTooLong(password)) {
      throw createError({
        statusCode: 400,
        message: '密码长度超过限制'
      })
    }

    // 登录失败锁定检查：在密码校验前先检查账号是否被锁定
    const lockoutStatus = await checkLoginLockout(event, username)
    if (lockoutStatus.locked) {
      throw createError({
        statusCode: 429,
        message: lockoutStatus.message || '账号已被锁定，请稍后再试'
      })
    }

    // 预取安全策略，供登录失败时记录使用（单行 PK 查询，开销可忽略）
    const securityPolicy = await getSecurityPolicy(event)

    const db = useDB(event)

    // 查找用户
    const user = await db.select().from(users).where(eq(users.username, username)).limit(1)

    if (user.length === 0) {
      // 用户不存在：执行一次假哈希校验，使响应时间与"密码错误"一致，防用户枚举
      await verifyPassword(password, FAKE_HASH)
      // 记录登录失败（与密码错误路径一致，维持时序等价，防用户枚举）
      await recordLoginFailure(event, username, securityPolicy)
      logLogin(event, { loginType: 'password', success: false })
      throw createError({
        statusCode: 401,
        message: '用户名或密码错误'
      })
    }

    const foundUser = user[0]!

    // 检查用户状态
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
      // 记录登录失败，超过阈值则锁定账号
      await recordLoginFailure(event, username, securityPolicy)
      logLogin(event, { userId: foundUser.id, loginType: 'password', success: false })
      throw createError({
        statusCode: 401,
        message: '用户名或密码错误'
      })
    }

    // 并行生成两个 token，节省一次 crypto.subtle 往返
    const jwtPayload = {
      userId: foundUser.id,
      username: foundUser.username,
      role: foundUser.role || 'user'
    }
    const [accessToken, refreshToken] = await Promise.all([
      generateAccessToken(event, jwtPayload),
      generateRefreshToken(event, jwtPayload)
    ])

    // 记录成功登录（fire-and-forget，不阻塞响应）
    logLogin(event, { userId: foundUser.id, loginType: 'password', success: true })

    // 登录成功：清除该账号的失败计数
    await clearLoginFailures(event, username)

    // 设置 cookie（统一使用 cookieOptions 确保 secure/path/sameSite 一致）
    setCookie(event, 'access_token', accessToken, cookieOptions(event, 7200))
    setCookie(event, 'refresh_token', refreshToken, cookieOptions(event, 2592000))

    // 创建会话记录（用于会话管理 / 强制下线），写入 KV 并设置 session_id cookie
    const sessionId = await createSession(event, foundUser.id, foundUser.username, foundUser.role || 'user')
    // sessionTimeout 若为 0/null 则回退到 7200（使用 || 而非 ?? 以排除 falsy 值）
    const sessionMaxAge = securityPolicy.sessionTimeout || 7200
    setCookie(event, 'session_id', sessionId, cookieOptions(event, sessionMaxAge))

    // 触发 user.login 事件（fire-and-forget，不阻塞主请求）
    triggerEvent(event, 'user.login', foundUser.id, {
      username: foundUser.username,
      email: foundUser.email,
      role: foundUser.role
    }).catch(err => console.error('triggerEvent(user.login) error:', err?.message || err))

    return {
      success: true,
      user: {
        id: foundUser.id,
        username: foundUser.username,
        email: foundUser.email,
        nickname: foundUser.nickname,
        role: foundUser.role
      },
      ...(foundUser.emailVerified === 0 && foundUser.email
        ? { emailUnverified: true, message: '您的邮箱尚未验证，请前往邮箱完成验证' }
        : {})
    }
  } catch (err: any) {
    // 如果已经是 H3 错误（如 createError），直接抛出，不要覆盖状态码和消息
    if (err.statusCode) {
      throw err
    }
    console.error('Login error:', err?.message, err?.stack)
    throw createError({
      statusCode: 500,
      message: '服务器内部错误'
    })
  }
})
