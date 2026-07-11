import { getEmailConfig } from '../../utils/email'

export default defineEventHandler(async (event) => {
  const config = await getEmailConfig(event)

  const apiKey = config.apiKey || ''
  // 脱敏：只显示后 4 位
  const maskedApiKey = apiKey.length > 4
    ? '****' + apiKey.slice(-4)
    : (apiKey ? '****' : '')

  return {
    apiKey: maskedApiKey,
    fromEmail: config.fromEmail || '',
    configured: !!(config.apiKey && config.fromEmail)
  }
})
