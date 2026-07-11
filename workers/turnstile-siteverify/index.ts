export interface Env {
  TURNSTILE_SECRET_KEY: string
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // 处理 CORS 预检请求
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders })
    }

    // 非 POST 请求返回提示
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ success: false, error: 'Method not allowed. Use POST.' }), {
        status: 405,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      })
    }

    let body: { token?: string; remoteip?: string }
    try {
      body = await request.json()
    } catch {
      return new Response(JSON.stringify({ success: false, error: 'Invalid JSON body' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      })
    }

    const { token, remoteip } = body

    if (!token) {
      return new Response(JSON.stringify({ success: false, error: 'Missing token' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      })
    }

    const formData = new FormData()
    formData.append('secret', env.TURNSTILE_SECRET_KEY)
    formData.append('response', token)
    // 转发客户端 IP，供 Cloudflare siteverify 做地域/频率校验
    // 验证 IP 格式（IPv4 或 IPv6），防止恶意输入
    if (remoteip && typeof remoteip === 'string') {
      const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/
      const ipv6 = /^[0-9a-fA-F:]+$/
      // 限制长度防止滥用；去除空格
      const ip = remoteip.trim()
      if (ip.length > 0 && ip.length <= 45 && (ipv4.test(ip) || ipv6.test(ip))) {
        formData.append('remoteip', ip)
      }
    }

    // 超时保护：5 秒内未响应则中止，避免 Worker 长时间挂起拖慢请求
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 5000)

    try {
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: formData,
        signal: controller.signal
      })

      const data = await response.json()
      return new Response(JSON.stringify(data), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      })
    } catch {
      return new Response(JSON.stringify({ success: false, error: 'Verification timed out or failed' }), {
        status: 504,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      })
    } finally {
      clearTimeout(timeoutId)
    }
  }
}