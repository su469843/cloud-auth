export default defineNuxtRouteMiddleware(async (to) => {
  // 登录页面不需要检查
  if (to.path === '/login') return

  try {
    const { authenticated } = await $fetch('/api/auth/session', {
      // SSR 时手动传递 cookie
      headers: process.server ? { cookie: useRequestHeaders(['cookie']).cookie || '' } : {}
    })
    if (!authenticated) {
      return navigateTo('/login')
    }
  } catch {
    return navigateTo('/login')
  }
})