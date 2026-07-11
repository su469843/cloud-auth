// 不需要登录态的公开页面白名单
const PUBLIC_PATHS = ['/login', '/register', '/forgot-password']

export default defineNuxtRouteMiddleware(async (to) => {
  // 公开页面跳过鉴权
  if (PUBLIC_PATHS.includes(to.path)) return

  try {
    const { authenticated, user } = await $fetch('/api/auth/session', {
      // SSR 时手动传递 cookie；客户端用 credentials 确保始终携带
      headers: process.server ? { cookie: useRequestHeaders(['cookie']).cookie || '' } : {},
      credentials: 'include'
    })
    if (!authenticated) {
      return navigateTo('/login')
    }

    // 管理后台页面需要管理员角色，普通用户重定向到首页
    if ((to.path === '/admin' || to.path.startsWith('/admin/')) && user?.role !== 'admin') {
      return navigateTo('/')
    }
  } catch (e: any) {
    // 仅对明确的认证失败（401/403）跳转登录页
    // 5xx / 网络瞬时错误不跳转，避免因后端抖动导致用户被反复踢出登录
    if (e?.statusCode === 401 || e?.statusCode === 403) {
      return navigateTo('/login')
    }
    // SSR 阶段遇到非认证错误时放行，让页面正常渲染（页面内的 API 调用会各自处理错误）
    // 客户端阶段遇到网络错误也放行，避免刷新时因一次网络抖动就闪退到登录页
    return
  }
})
