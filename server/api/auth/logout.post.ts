export default defineEventHandler(async (event) => {
  // 清除 cookie（必须指定 path 与设置时一致）
  deleteCookie(event, 'access_token', { path: '/', secure: true, sameSite: 'lax' })
  deleteCookie(event, 'refresh_token', { path: '/', secure: true, sameSite: 'lax' })

  return {
    success: true,
    message: '已退出登录'
  }
})