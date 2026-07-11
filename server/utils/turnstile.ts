import type { H3Event } from 'h3'

// 通过 hCaptcha API 校验人机验证 token
// 文档：https://docs.hcaptcha.com/
export const verifyTurnstile = async (event: H3Event, token: string | undefined): Promise<boolean> => {
  if (!token) return false

  const config = useRuntimeConfig(event)
  const secret = config.hcaptchaSecretKey as string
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
