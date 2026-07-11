import type { H3Event } from 'h3'

interface JwtPayload {
  userId: string
  username: string
  role: string
  exp?: number
}

// 从 Cloudflare 运行时环境读取 JWT_SECRET（Pages secret 注入到 event.context.cloudflare.env）
// 本地开发时回退到 useRuntimeConfig()（基于 .env）
const getJwtSecret = (event: H3Event): string => {
  return event.context.cloudflare?.env?.JWT_SECRET
    || useRuntimeConfig(event).jwtSecret
    || ''
}

export const generateAccessToken = async (event: H3Event, payload: JwtPayload): Promise<string> => {
  return signJwt({ ...payload, exp: Math.floor(Date.now() / 1000) + 7200 }, getJwtSecret(event))
}

export const generateRefreshToken = async (event: H3Event, payload: JwtPayload): Promise<string> => {
  return signJwt({ ...payload, exp: Math.floor(Date.now() / 1000) + 2592000 }, getJwtSecret(event))
}

export const verifyToken = async (event: H3Event, token: string): Promise<JwtPayload | null> => {
  return verifyJwt(token, getJwtSecret(event))
}

async function signJwt(payload: JwtPayload, secret: string): Promise<string> {
  // 密钥缺失保护：防止使用空/弱密钥签发可伪造的 token
  if (!secret || secret.length < 16) {
    throw createError({
      statusCode: 500,
      message: 'JWT 密钥未配置或长度不足，请设置环境变量 JWT_SECRET'
    })
  }
  const encoder = new TextEncoder()
  
  const header = encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payloadBytes = encoder.encode(JSON.stringify(payload))
  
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

async function verifyJwt(token: string, secret: string): Promise<JwtPayload | null> {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null

    const [headerBase64, payloadBase64, signatureBase64] = parts

    // 显式校验 header 的 alg/typ，防御 alg confusion 等攻击
    const headerJson = JSON.parse(new TextDecoder().decode(decodeBase64Url(headerBase64!)))
    if (headerJson?.alg !== 'HS256' || headerJson?.typ !== 'JWT') return null

    const encoder = new TextEncoder()
    const signingInput = encoder.encode(`${headerBase64!}.${payloadBase64!}`)
    const keyBytes = encoder.encode(secret)

    const cryptoKey = await crypto.subtle.importKey(
      'raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
    )
    
    const sigRaw = decodeBase64Url(signatureBase64!)
    const signature = new Uint8Array(sigRaw.buffer.slice(sigRaw.byteOffset, sigRaw.byteOffset + sigRaw.byteLength)) as Uint8Array<ArrayBuffer>
    
    const isValid: boolean = await crypto.subtle.verify(
      'HMAC', cryptoKey, signature, signingInput
    )

    if (!isValid) return null

    // 统一用 TextDecoder 解码 UTF-8，替代已废弃的 escape()
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(payloadBase64!)))

    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null
    }

    return payload as JwtPayload
  } catch {
    return null
  }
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
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}