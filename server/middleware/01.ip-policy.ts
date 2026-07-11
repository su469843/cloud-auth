import { getSecurityPolicy, checkIpPolicy } from '../utils/security'

export default defineEventHandler(async (event) => {
  const path = event.path

  // 仅对页面与 API 请求生效，跳过静态资源
  // 静态资源（/_nuxt/、favicon 等）无需 IP 策略校验
  if (path.startsWith('/_nuxt/') || path.startsWith('/favicon') || path.match(/\.(ico|png|jpg|svg|css|js|woff2?)$/)) {
    return
  }

  let policy
  try {
    policy = await getSecurityPolicy(event)
  } catch (error) {
    // 策略读取失败时 fail-open，避免锁死所有用户
    console.error('IP policy: failed to load security policy:', error)
    return
  }

  const result = checkIpPolicy(event, policy)

  if (!result.allowed) {
    throw createError({
      statusCode: 403,
      message: result.message || '访问被拒绝'
    })
  }
})
