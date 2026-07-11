import { oauthTokens } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { cookieOptions } from '../../utils/cookies'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  // 先读取 access_token（撤销用），再清除 cookie
  const accessToken = getCookie(event, 'access_token')

  // 服务端撤销：将当前用户的 OAuth token 标记为已撤销，避免登出后 token 仍可用
  if (accessToken) {
    try {
      const db = useDB(event)
      await db.update(oauthTokens)
        .set({ revoked: 1, updatedAt: Date.now() })
        .where(eq(oauthTokens.accessToken, accessToken))
    } catch {
      // 撤销失败不阻断登出流程
    }
  }

  // 清除 cookie（必须与 setCookie 使用完全相同的 secure/path/sameSite，否则浏览器不会删除原 cookie）
  deleteCookie(event, 'access_token', cookieOptions(event))
  deleteCookie(event, 'refresh_token', cookieOptions(event))
  deleteCookie(event, 'session_id', cookieOptions(event))

  return {
    success: true,
    message: '已退出登录'
  }
})
