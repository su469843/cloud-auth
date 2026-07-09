import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { hashPassword, generateId } from '../../utils/crypto'
import { generateAccessToken, generateRefreshToken } from '../../utils/jwt'
import { logLogin } from '../../utils/logger'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  try {
  const body = await readBody(event)
  const { username, password, email, nickname } = body

  if (!username || !password) {
    throw createError({
      statusCode: 400,
      message: '用户名和密码不能为空'
    })
  }

  if (username.length < 3 || username.length > 20) {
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

  const db = useDB(event)

  // 检查用户名是否已存在
  const existingUser = await db.select().from(users).where(eq(users.username, username)).limit(1)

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

  await db.insert(users).values({
    id: userId,
    username,
    passwordHash: hashedPassword,
    email: email || null,
    nickname: nickname || null,
    provider: 'local',
    status: 1,
    role
  })

  // 注册成功后自动登录，设置 cookie
  const jwtPayload = {
    userId,
    username,
    role
  }

  const accessToken = await generateAccessToken(event, jwtPayload)
  const refreshToken = await generateRefreshToken(event, jwtPayload)

  setCookie(event, 'access_token', accessToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 7200
  })

  setCookie(event, 'refresh_token', refreshToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 2592000
  })

  await logLogin(event, { userId, loginType: 'password', success: true })

  return {
    success: true,
    message: isFirstUser ? '注册成功，您已成为系统管理员' : '注册成功',
    user: {
      id: userId,
      username,
      email,
      nickname,
      role
    }
  }
  } catch (err: any) {
    if (err.statusCode) {
      throw err
    }
    console.error('Register error:', err.message, err.stack)
    throw createError({
      statusCode: 500,
      message: '服务器内部错误'
    })
  }
})