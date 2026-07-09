import * as bcrypt from 'bcryptjs'

export interface Env {
  sso_db: D1Database
  sso_kv: KVNamespace
  JWT_SECRET: string
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url)
    const path = url.pathname

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization'
        }
      })
    }

    if (path === '/api/auth/login' && request.method === 'POST') {
      return handleLogin(request, env)
    }

    if (path === '/api/admin/stats' && request.method === 'GET') {
      return handleStats(request, env)
    }

    if (path === '/api/admin/users' && request.method === 'GET') {
      return handleUsers(request, env)
    }

    return new Response('Not found', { status: 404 })
  }
}

async function handleLogin(request: Request, env: Env): Promise<Response> {
  try {
    const { username, password } = await request.json()

    if (!username || !password) {
      return new Response(JSON.stringify({ error: '用户名和密码不能为空' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    const { results } = await env.sso_db.prepare(
      'SELECT * FROM users WHERE username = ? AND status = 1 LIMIT 1'
    ).bind(username).all()

    if (results.length === 0) {
      return new Response(JSON.stringify({ error: '用户名或密码错误' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    const user = results[0]

    const isValid = await bcrypt.compare(password, user.password_hash)
    if (!isValid) {
      return new Response(JSON.stringify({ error: '用户名或密码错误' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      })
    }

    const accessToken = await generateJWT({ userId: user.id, username: user.username, role: user.role }, env.JWT_SECRET)

    return new Response(JSON.stringify({
      success: true,
      user: { id: user.id, username: user.username, email: user.email, nickname: user.nickname, role: user.role },
      access_token: accessToken
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  } catch (error: any) {
    console.error('Login error:', error.message)
    return new Response(JSON.stringify({ error: '服务器错误: ' + error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
}

async function handleStats(request: Request, env: Env): Promise<Response> {
  try {
    const { results: userCount } = await env.sso_db.prepare('SELECT COUNT(*) as count FROM users').all()
    const { results: clientCount } = await env.sso_db.prepare('SELECT COUNT(*) as count FROM oauth_clients').all()

    return new Response(JSON.stringify({
      totalUsers: userCount[0].count,
      totalClients: clientCount[0].count
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    })
  } catch (error) {
    console.error('Stats error:', error)
    return new Response(JSON.stringify({ error: '服务器错误' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    })
  }
}

async function handleUsers(request: Request, env: Env): Promise<Response> {
  try {
    const { results } = await env.sso_db.prepare(
      'SELECT id, username, email, nickname, role, status, created_at FROM users ORDER BY created_at DESC LIMIT 20'
    ).all()

    return new Response(JSON.stringify({
      users: results.map((u: any) => ({
        ...u,
        status: u.status === 1 ? '启用' : '禁用',
        createdAt: new Date(u.created_at).toISOString()
      }))
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    })
  } catch (error) {
    console.error('Users error:', error)
    return new Response(JSON.stringify({ error: '服务器错误' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
    })
  }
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

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}