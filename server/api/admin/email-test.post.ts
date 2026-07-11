import { sendEmail } from '../../utils/email'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { to } = body || {}

  if (!to || typeof to !== 'string') {
    throw createError({
      statusCode: 400,
      message: '收件人邮箱不能为空'
    })
  }

  const result = await sendEmail(event, {
    to,
    subject: 'Cloud Auth 测试邮件',
    html: '<div style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1e293b;"><h2 style="color: #4f46e5; margin-bottom: 16px;">Cloud Auth 测试邮件</h2><p style="line-height: 1.6;">这是一封来自 Cloud Auth 的测试邮件。</p><p style="line-height: 1.6;">如果你收到了这封邮件，说明邮件服务配置正确。</p><p style="margin-top: 24px; font-size: 12px; color: #94a3b8;">此邮件由系统自动发送，请勿直接回复。</p></div>'
  })

  return {
    success: result.success,
    message: result.success ? '测试邮件发送成功' : '测试邮件发送失败',
    error: result.error
  }
})
