// 不需要登录态的公开页面白名单
const PUBLIC_PATHS = ['/login', '/register', '/forgot-password']

// JWT payload 基础类型（仅用于中间件层面的快速检查）
interface JwtPayload {
  userId: string
  username: string
  role: string
  exp?: number
}

// 仅 base64 解码 JWT payload（不做签名校验），获取用户信息用于路由级鉴权。
// 签名校验由各 API endpoint 自行完成，中间件层只需确认 token 未过期且角色匹配。
const decodeJwtPayload = (token: string): JwtPayload | null => {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const payload = JSON.parse(atob(parts[1]!.replace(/-/g, '+').replace(/_/g, '/')))
    return payload as JwtPayload
  } catch {
    return null
  }
}

export default defineNuxtRouteMiddleware(async (to) => {
  // 公开页面跳过鉴权
  if (PUBLIC_PATHS.includes(to.path)) return

  if (process.server) {
    // ── SSR 路径 ──────────────────────────────────────────
    // 不调 $fetch('/api/auth/session') 避免嵌套 HTTP 请求叠加 CPU 时间。
    // Cloudflare Workers 免费版 CPU 限制仅 10ms，嵌套请求容易超时导致 Worker 被 kill → 503。
    // 直接读取 cookie 中的 JWT，base64 解码 payload 做快速校验。
    const cookieStr = useRequestHeaders(['cookie']).cookie || ''
    const match = cookieStr.match(/(?:^|;\s*)access_token=([^;]+)/)
    if (!match) return navigateTo('/login')

    const payload = decodeJwtPayload(match[1]!)
    if (!payload || (payload.exp && payload.exp < Math.floor(Date.now() / 1000))) {
      return navigateTo('/login')
    }

    // 管理后台页面需要管理员角色
    if ((to.path === '/admin' || to.path.startsWith('/admin/')) && payload.role !== 'admin') {
      return navigateTo('/')
    }

    // SSR 通过，继续渲染（页面内的 API 调用会各自负责验证）
    return
  }

  // ── 客户端路径 ──────────────────────────────────────────
  try {
    const { authenticated, user } = await $fetch('/api/auth/session', {
      credentials: 'include'
    })
    if (!authenticated) {
      return navigateTo('/login')
    }

    if ((to.path === '/admin' || to.path.startsWith('/admin/')) && user?.role !== 'admin') {
      return navigateTo('/')
    }
  } catch (e: any) {
    if (e?.statusCode === 401 || e?.statusCode === 403) {
      return navigateTo('/login')
    }
    return
  }
})
