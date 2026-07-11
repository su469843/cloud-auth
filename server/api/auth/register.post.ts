import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { hashPassword, generateId, isPasswordTooLong, generateNumericCode } from '../../utils/crypto'
import { generateAccessToken, generateRefreshToken } from '../../utils/jwt'
import { verifyTurnstile } from '../../utils/turnstile'
import { cookieOptions } from '../../utils/cookies'
import { logLogin } from '../../utils/logger'
import { validatePasswordStrength, getSecurityPolicy } from '../../utils/security'
import { sendEmail } from '../../utils/email'
import { triggerEvent } from '../../utils/events'
import { eq } from 'drizzle-orm'

// 基本邮箱格式校验
const isValidEmail = (email: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default defineEventHandler(async (event) => {
  try {
    const body = await readBody(event)
    const { username, password, email, nickname, turnstileToken } = body || {}

    if (!username || !password) {
      throw createError({
        statusCode: 400,
        message: '用户名和密码不能为空'
      })
    }

    // 校验 Turnstile token
    const turnstileOk = await verifyTurnstile(event, turnstileToken)
    if (!turnstileOk) {
      throw createError({
        statusCode: 400,
        message: '人机验证失败，请重试'
      })
    }

    // 用户名规范化：trim 并统一小写，避免大小写/空白差异导致的登录问题
    const normalizedUsername = String(username).trim().toLowerCase()

    if (normalizedUsername.length < 3 || normalizedUsername.length > 20) {
      throw createError({
        statusCode: 400,
        message: '用户名长度必须在3-20个字符之间'
      })
    }

    if (password.length < 6) {
      throw createError({
        statusCode: 400,
        message: '密码长度不能少于6个字符'
      })
    }

    // 密码长度上限校验，防止 DoS
    if (isPasswordTooLong(password)) {
      throw createError({
        statusCode: 400,
        message: '密码长度超过限制'
      })
    }

    // 密码强度校验：根据安全策略中心配置的规则校验
    const securityPolicy = await getSecurityPolicy(event)
    const strengthCheck = validatePasswordStrength(password, securityPolicy)
    if (!strengthCheck.valid) {
      throw createError({
        statusCode: 400,
        message: strengthCheck.message
      })
    }

    // 邮箱格式校验（可选字段，提供时才校验）
    if (email && !isValidEmail(email)) {
      throw createError({
        statusCode: 400,
        message: '邮箱格式不正确'
      })
    }

    const db = useDB(event)

    // 检查用户名是否已存在
    const existingUser = await db.select().from(users).where(eq(users.username, normalizedUsername)).limit(1)

    if (existingUser.length > 0) {
      throw createError({
        statusCode: 409,
        message: '用户名已存在'
      })
    }

    // 判断是否为第一个用户：如果是，则设为管理员
    const allUsers = await db.select().from(users).limit(1)
    const isFirstUser = allUsers.length === 0
    const role = isFirstUser ? 'admin' : 'user'

    // 创建用户
    const hashedPassword = await hashPassword(password)
    const userId = generateId()

    try {
      await db.insert(users).values({
        id: userId,
        username: normalizedUsername,
        passwordHash: hashedPassword,
        email: email || null,
        nickname: nickname || null,
        provider: 'local',
        status: 1,
        role
      })
    } catch (insertErr: any) {
      // 并发竞态：唯一约束冲突映射为 409，而非 500
      if (insertErr?.message?.includes('UNIQUE') || insertErr?.message?.includes('unique')) {
        throw createError({
          statusCode: 409,
          message: '用户名已存在'
        })
      }
      throw insertErr
    }

    // 注册成功后自动登录，设置 cookie
    const jwtPayload = {
      userId,
      username: normalizedUsername,
      role
    }

    const [accessToken, refreshToken] = await Promise.all([
      generateAccessToken(event, jwtPayload),
      generateRefreshToken(event, jwtPayload)
    ])

    setCookie(event, 'access_token', accessToken, cookieOptions(event, 7200))

    setCookie(event, 'refresh_token', refreshToken, cookieOptions(event, 2592000))

    logLogin(event, { userId, loginType: 'password', success: true })

    // 触发 user.register 事件（fire-and-forget，不阻塞主请求）
    triggerEvent(event, 'user.register', userId, {
      username: normalizedUsername,
      email: email || null,
      nickname: nickname || null,
      role
    }).catch(err => console.error('triggerEvent(user.register) error:', err?.message || err))

    // 注册成功后异步发送验证邮件（fire-and-forget，失败不影响注册成功）
    if (email) {
      ;(async () => {
        try {
          const verifyCode = generateNumericCode(6)
          const kv = event.context.cloudflare?.env?.sso_kv
          if (kv) {
            await kv.put(`email_verify:${email}`, verifyCode, { expirationTtl: 1800 })
          }
          await sendEmail(event, {
            to: email,
            templateName: 'verify-email',
            variables: { code: verifyCode }
          })
        } catch (err: any) {
          console.error('Failed to send verification email after register:', err?.message || err)
        }
      })()
    }

    return {
      success: true,
      message: isFirstUser ? '注册成功，您已成为系统管理员' : '注册成功',
      user: {
        id: userId,
        username: normalizedUsername,
        email,
        nickname,
        role
      }
    }
  } catch (err: any) {
    if (err.statusCode) {
      throw err
    }
    console.error('Register error:', err?.message, err?.stack)
    throw createError({
      statusCode: 500,
      message: '服务器内部错误'
    })
  }
})
