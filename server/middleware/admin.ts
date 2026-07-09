export default defineEventHandler(async (event) => {
  const path = event.path

  // 只对管理后台 API 进行权限检查
  if (path.startsWith('/api/admin')) {
    const user = event.context.user

    if (!user) {
      throw createError({
        statusCode: 401,
        message: '未登录'
      })
    }

    if (user.role !== 'admin') {
      throw createError({
        statusCode: 403,
        message: '权限不足'
      })
    }
  }
})