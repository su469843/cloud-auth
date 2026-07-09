import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { verifyPassword } from '../../utils/crypto'
import { generateAccessToken, generateRefreshToken } from '../../utils/jwt'
import { logLogin } from '../../utils/logger'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  try {
  const body = await readBody(event)
  const { username, password } = body

  if (!username || !password) {
    throw createError({
      statusCode: 400,
      message: '用户名和密码不能为空'
    })
  }

  const db = useDB(event)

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

  // 检查用户状态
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
  const accessToken = await generateAccessToken(event, {
    userId: foundUser.id,
    username: foundUser.username,
    role: foundUser.role || 'user'
  })

  const refreshToken = await generateRefreshToken(event, {
    userId: foundUser.id,
    username: foundUser.username,
    role: foundUser.role || 'user'
  })

  // 记录成功登录
  await logLogin(event, { userId: foundUser.id, loginType: 'password', success: true })

  // 设置 cookie（必须指定 path: '/' 否则默认限定为 /api/auth/ 路径，导致 /api/admin/* 请求收不到 cookie）
  setCookie(event, 'access_token', accessToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 7200 // 2小时
  })

  setCookie(event, 'refresh_token', refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 2592000 // 30天
  })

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
  } catch (err: any) {
    // 如果已经是 H3 错误（如 createError），直接抛出，不要覆盖状态码和消息
    if (err.statusCode) {
      throw err
    }
    console.error('Login error:', err.message, err.stack)
    throw createError({
      statusCode: 500,
      message: '服务器内部错误'
    })
  }
})