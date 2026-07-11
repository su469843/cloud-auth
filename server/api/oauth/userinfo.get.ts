import { oauthTokens, users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { scopeIncludes } from '../../utils/oauth-helpers'
import { eq, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  // 从 Authorization header 获取 token
  const authHeader = getHeader(event, 'authorization')

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw createError({
      statusCode: 401,
      message: '缺少 Authorization header 或格式不正确'
    })
  }

  const accessToken = authHeader.substring(7)

  const db = useDB(event)

  // 验证 token
  const tokenResult = await db.select().from(oauthTokens).where(
    and(eq(oauthTokens.accessToken, accessToken), eq(oauthTokens.revoked, 0))
  ).limit(1)

  if (tokenResult.length === 0) {
    throw createError({
      statusCode: 401,
      message: '无效的 access_token'
    })
  }

  const foundToken = tokenResult[0]!

  // 检查 token 是否过期
  if (foundToken.expiresAt < Date.now()) {
    throw createError({
      statusCode: 401,
      message: 'access_token 已过期'
    })
  }

  // 获取用户信息
  const user = await db.select().from(users).where(eq(users.id, foundToken.userId)).limit(1)

  if (user.length === 0) {
    throw createError({
      statusCode: 404,
      message: '用户不存在'
    })
  }

  const foundUser = user[0]!

  // 根据 scope 返回不同的用户信息
  const scope = foundToken.scope || 'basic'

  return {
    id: foundUser.id,
    username: foundUser.username,
    nickname: foundUser.nickname || foundUser.username,
    email: scopeIncludes(scope, 'email') ? foundUser.email : undefined,
    avatar_url: foundUser.avatarUrl
  }
})