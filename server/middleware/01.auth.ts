import { verifyToken } from '../utils/jwt'
import { cookieOptions } from '../utils/cookies'

export default defineEventHandler(async (event) => {
  const path = event.path

  // 注意：Nitro 按 server/middleware 下文件名字母序执行中间件。
  // 本文件命名为 01.auth.ts 以确保在 02.admin.ts 之前执行，
  // 从而先设置 event.context.user 供后续中间件使用。
  if (path.startsWith('/api/admin') || path === '/admin' || path.startsWith('/admin/') || path === '/oauth/authorize') {
    const accessToken = getCookie(event, 'access_token')

    if (!accessToken) {
      if (path.startsWith('/api')) {
        throw createError({
          statusCode: 401,
          message: '未登录'
        })
      }

      return sendRedirect(event, '/login')
    }

    const payload = await verifyToken(event, accessToken)

    if (!payload) {
      // 删除 cookie 时必须与 setCookie 使用完全相同的 secure 标志，
      // 否则浏览器会创建一个重复的 cookie 而非删除原 cookie
      deleteCookie(event, 'access_token', cookieOptions(event))

      if (path.startsWith('/api')) {
        throw createError({
          statusCode: 401,
          message: '登录状态已失效'
        })
      }

      return sendRedirect(event, '/login')
    }

    event.context.user = payload
  }
})
