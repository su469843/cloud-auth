export interface Env {
  sso_db: D1Database
  sso_kv: KVNamespace
  JWT_SECRET: string
  // 逗号分隔的允许 origin 列表（如 https://app.example.com,https://app.pages.dev）
  // 留空则回退到生产主域名；若都不存在则拒绝所有跨源请求
  ALLOWED_ORIGINS?: string
}

// 允许的 origin 集合：从环境变量读取并解析
const getAllowedOrigins = (env: Env): Set<string> => {
  const origins = new Set<string>()
  if (env.ALLOWED_ORIGINS) {
    for (const o of env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean)) {
      origins.add(o.replace(/\/+$/, ''))
    }
  }
  // 回退到默认生产域名
  origins.add('https://cloud-auth-9hi.pages.dev')
  return origins
}

// 根据请求的 Origin 头生成 CORS 头：仅当 origin 在白名单时回显（避免 ACAO: *）
const buildCorsHeaders = (request: Request, env: Env): Record<string, string> => {
  const allowed = getAllowedOrigins(env)
  const requestOrigin = request.headers.get('Origin')
  const baseHeaders: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin'
  }
  if (requestOrigin && allowed.has(requestOrigin.replace(/\/+$/, ''))) {
    baseHeaders['Access-Control-Allow-Origin'] = requestOrigin
  }
  return baseHeaders
}

const MAX_PASSWORD_LENGTH = 128

// 恒定时间比较，避免时序侧信道
function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return result === 0
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary)
}

function fromBase64(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

// PBKDF2-SHA256 密码校验，与主应用格式一致：pbkdf2_sha256$iterations$salt$hash
async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$')
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') {
    return false
  }

  const iterations = parseInt(parts[1]!, 10)
  if (!Number.isFinite(iterations) || iterations <= 0) {
    return false
  }
  const salt = fromBase64(parts[2]!) as Uint8Array<ArrayBuffer>
  const expectedHash = parts[3]!

  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(password),
    { name: 'PBKDF2' }, false, ['deriveBits']
  )

  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    key, 256
  ) as ArrayBuffer

  const computedHash = toBase64(new Uint8Array(derivedBits))
  return constantTimeEqual(computedHash, expectedHash)
}

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

function decodeBase64Url(str: string): Uint8Array {
  const base64 = str.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - base64.length % 4) % 4)
  return fromBase64(padded)
}

async function generateJWT(payload: { userId: string; username: string; role: string }, secret: string): Promise<string> {
  const encoder = new TextEncoder()

  const header = encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payloadWithExp = { ...payload, exp: Math.floor(Date.now() / 1000) + 7200 }
  const payloadBytes = encoder.encode(JSON.stringify(payloadWithExp))

  const headerBase64 = encodeBase64Url(header)
  const payloadBase64 = encodeBase64Url(payloadBytes)

  const signingInput = encoder.encode(`${headerBase64}.${payloadBase64}`)
  const keyBytes = encoder.encode(secret)

  const cryptoKey = await crypto.subtle.importKey(
    'raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  )

  const signatureBytes = await crypto.subtle.sign('HMAC', cryptoKey, signingInput)
  const signatureBase64 = encodeBase64Url(new Uint8Array(signatureBytes))

  return `${headerBase64}.${payloadBase64}.${signatureBase64}`
}

// JWT 校验：验证签名和过期时间
async function verifyJWT(token: string, secret: string): Promise<any | null> {
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [headerB64, payloadB64, signatureB64] = parts
  const encoder = new TextEncoder()
  const signingInput = encoder.encode(`${headerB64}.${payloadB64}`)

  try {
    const keyBytes = encoder.encode(secret)
    const cryptoKey = await crypto.subtle.importKey(
      'raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
    )

    const sigRaw = decodeBase64Url(signatureB64!)
    const sigBuf = sigRaw.buffer.slice(sigRaw.byteOffset, sigRaw.byteOffset + sigRaw.byteLength) as ArrayBuffer
    const signature = new Uint8Array(sigBuf) as Uint8Array<ArrayBuffer>
    const valid = await crypto.subtle.verify('HMAC', cryptoKey, signature, signingInput)
    if (!valid) return null

    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(payloadB64!)))
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null

    return payload
  } catch {
    return null
  }
}

function json(data: any, status: number, request: Request, env: Env): Response {
  const cors = buildCorsHeaders(request, env)
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors }
  })
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname
    const cors = buildCorsHeaders(request, env)

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: cors })
    }

    if (path === '/api/auth/login' && request.method === 'POST') {
      return handleLogin(request, env)
    }

    // admin 端点需要鉴权
    if (path.startsWith('/api/admin/')) {
      const authHeader = request.headers.get('Authorization')
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return json({ error: '未授权访问' }, 401, request, env)
      }
      const token = authHeader.slice(7)
      const payload = await verifyJWT(token, env.JWT_SECRET)
      if (!payload) {
        return json({ error: '登录状态已失效' }, 401, request, env)
      }
      if (payload.role !== 'admin') {
        return json({ error: '需要管理员权限' }, 403, request, env)
      }

      if (path === '/api/admin/stats' && request.method === 'GET') {
        return handleStats(request, env)
      }
      if (path === '/api/admin/users' && request.method === 'GET') {
        return handleUsers(request, env)
      }
    }

    return new Response('Not found', { status: 404 })
  }
}

async function handleLogin(request: Request, env: Env): Promise<Response> {
  try {
    const { username, password } = await request.json()

    if (!username || !password) {
      return json({ error: '用户名和密码不能为空' }, 400, request, env)
    }

    // 密码长度上限校验，防止 DoS
    if (typeof password === 'string' && password.length > MAX_PASSWORD_LENGTH) {
      return json({ error: '密码长度超过限制' }, 400, request, env)
    }

    // 列投影，避免 SELECT * 暴露不必要的字段
    const { results } = await env.sso_db.prepare(
      'SELECT id, username, email, nickname, role, status, password_hash FROM users WHERE username = ? AND status = 1 LIMIT 1'
    ).bind(username).all()

    if (results.length === 0) {
      return json({ error: '用户名或密码错误' }, 401, request, env)
    }

    const user = results[0] as any

    // 使用 PBKDF2 校验（与主应用一致），替代不兼容的 bcrypt
    const isValid = await verifyPassword(password, user.password_hash)
    if (!isValid) {
      return json({ error: '用户名或密码错误' }, 401, request, env)
    }

    const accessToken = await generateJWT(
      { userId: user.id, username: user.username, role: user.role },
      env.JWT_SECRET
    )

    return json({
      success: true,
      user: { id: user.id, username: user.username, email: user.email, nickname: user.nickname, role: user.role },
      access_token: accessToken
    }, 200, request, env)
  } catch {
    // 不向客户端泄露内部错误细节
    console.error('Login error in auth-test Worker')
    return json({ error: '服务器内部错误' }, 500, request, env)
  }
}

async function handleStats(request: Request, env: Env): Promise<Response> {
  try {
    const { results: userCount } = await env.sso_db.prepare('SELECT COUNT(*) as count FROM users').all<{count: number}>()
    const { results: clientCount } = await env.sso_db.prepare('SELECT COUNT(*) as count FROM oauth_clients').all<{count: number}>()

    return json({
      totalUsers: userCount[0]!.count,
      totalClients: clientCount[0]!.count
    }, 200, request, env)
  } catch {
    console.error('Stats error in auth-test Worker')
    return json({ error: '服务器内部错误' }, 500, request, env)
  }
}

async function handleUsers(request: Request, env: Env): Promise<Response> {
  try {
    const { results } = await env.sso_db.prepare(
      'SELECT id, username, email, nickname, role, status, created_at FROM users ORDER BY created_at DESC LIMIT 20'
    ).all()

    return json({
      users: results.map((u: any) => ({
        ...u,
        status: u.status === 1 ? '启用' : '禁用',
        createdAt: new Date(u.created_at).toISOString()
      }))
    }, 200, request, env)
  } catch {
    console.error('Users error in auth-test Worker')
    return json({ error: '服务器内部错误' }, 500, request, env)
  }
}
