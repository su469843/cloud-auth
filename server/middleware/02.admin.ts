// 安全状态变更方法：这些方法必须携带 Origin/Referer 头进行 CSRF 纵深防御
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// 获取允许的 Origin 列表（支持多域名：自定义域名 + pages.dev 域名）
const getAllowedOrigins = (event: any): string[] => {
  const origins: string[] = []

  // 1. ALLOWED_ORIGINS 环境变量（逗号分隔，支持多个自定义域名）
  const allowed = event.context.cloudflare?.env?.ALLOWED_ORIGINS
    || process.env.ALLOWED_ORIGINS
  if (allowed) {
    for (const o of allowed.split(',')) {
      const trimmed = o.trim().replace(/\/+$/, '')
      if (trimmed) origins.push(trimmed)
    }
  }

  // 2. NUXT_PUBLIC_BASE_URL（兼容旧配置）
  const baseUrl = event.context.cloudflare?.env?.NUXT_PUBLIC_BASE_URL
    || process.env.NUXT_PUBLIC_BASE_URL
    || ''
  if (baseUrl) {
    const trimmed = baseUrl.replace(/\/+$/, '')
    if (trimmed && !origins.includes(trimmed)) origins.push(trimmed)
  }

  return origins
}

export default defineEventHandler(async (event) => {
  const path = event.path

  // 依赖 01.auth.ts 已先执行并设置 event.context.user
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

    // CSRF 纵深防御：状态变更方法必须携带与配置的 origin 一致的 Origin 头
    if (STATE_CHANGING_METHODS.has(event.method || '')) {
      const allowedOrigins = getAllowedOrigins(event)
      if (allowedOrigins.length > 0) {
        const requestOrigin = getRequestHeader(event, 'origin')
        const normalizedOrigin = requestOrigin?.replace(/\/+$/, '') || ''
        if (!normalizedOrigin || !allowedOrigins.includes(normalizedOrigin)) {
          throw createError({
            statusCode: 403,
            message: 'CSRF 校验失败：来源不被允许'
          })
        }
      }
    }
  }
})
