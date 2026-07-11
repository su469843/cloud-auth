import type { H3Event } from 'h3'

// 从 Cloudflare 运行时环境读取 HCAPTCHA_SECRET_KEY（Pages secret 注入到 event.context.cloudflare.env）
// 本地开发时回退到 useRuntimeConfig()（基于 .env）
const getHcaptchaSecret = (event: H3Event): string => {
  return (event.context.cloudflare?.env?.HCAPTCHA_SECRET_KEY as string)
    || useRuntimeConfig(event).hcaptchaSecretKey
    || ''
}

// 通过 hCaptcha API 校验人机验证 token
// 文档：https://docs.hcaptcha.com/
export const verifyTurnstile = async (event: H3Event, token: string | undefined): Promise<boolean> => {
  if (!token) return false

  const secret = getHcaptchaSecret(event)
  if (!secret) return false

  try {
    const res = await fetch('https://api.hcaptcha.com/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        response: token,
        secret
      })
    })

    if (!res.ok) return false

    const data = await res.json() as { success?: boolean }
    return data.success === true
  } catch {
    return false
  }
}
