import { verifyToken } from '../utils/jwt'

export default defineEventHandler(async (event) => {
  const path = event.path

  if (path.startsWith('/api/admin') || path.startsWith('/admin') || path === '/oauth/authorize') {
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
      deleteCookie(event, 'access_token', { path: '/', secure: true, sameSite: 'lax' })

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