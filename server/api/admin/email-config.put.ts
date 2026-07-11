import { getEmailConfig } from '../../utils/email'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { apiKey, fromEmail } = body || {}

  if (apiKey === undefined || fromEmail === undefined) {
    throw createError({
      statusCode: 400,
      message: 'apiKey 和 fromEmail 不能为空'
    })
  }

  const env = event.context.cloudflare?.env as any
  const kv = env?.EMAIL_KV || env?.sso_kv

  if (!kv) {
    throw createError({
      statusCode: 500,
      message: 'KV 命名空间未配置（EMAIL_KV），无法持久化邮件配置'
    })
  }

  // 若提交的 apiKey 为空或为脱敏值（以 **** 开头），保留已有 key，避免覆盖丢失
  let finalApiKey = apiKey
  if (!apiKey || apiKey.startsWith('****')) {
    const existing = await getEmailConfig(event)
    finalApiKey = existing.apiKey
  }

  try {
    await kv.put('email_config', JSON.stringify({
      apiKey: finalApiKey,
      fromEmail
    }))
  } catch (error: any) {
    throw createError({
      statusCode: 500,
      message: '保存邮件配置失败：' + (error?.message || String(error))
    })
  }

  return {
    success: true,
    message: '邮件配置保存成功'
  }
})
