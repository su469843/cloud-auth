import type { H3Event } from 'h3'

interface JwtPayload {
  userId: string
  username: string
  role: string
  exp?: number
}

export const generateAccessToken = async (event: H3Event, payload: JwtPayload): Promise<string> => {
  const config = useRuntimeConfig(event)
  return signJwt({ ...payload, exp: Math.floor(Date.now() / 1000) + 7200 }, config.jwtSecret)
}

export const generateRefreshToken = async (event: H3Event, payload: JwtPayload): Promise<string> => {
  const config = useRuntimeConfig(event)
  return signJwt({ ...payload, exp: Math.floor(Date.now() / 1000) + 2592000 }, config.jwtSecret)
}

export const verifyToken = async (event: H3Event, token: string): Promise<JwtPayload | null> => {
  const config = useRuntimeConfig(event)
  return verifyJwt(token, config.jwtSecret)
}

async function signJwt(payload: JwtPayload, secret: string): Promise<string> {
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
    
    const encoder = new TextEncoder()
    const signingInput = encoder.encode(`${headerBase64}.${payloadBase64}`)
    const keyBytes = encoder.encode(secret)
    
    const cryptoKey = await crypto.subtle.importKey(
      'raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']
    )
    
    const signature = decodeBase64Url(signatureBase64)
    
    const isValid = await crypto.subtle.verify(
      'HMAC', cryptoKey, signature, signingInput
    )
    
    if (!isValid) return null
    
    const payload = JSON.parse(decodeURIComponent(escape(atob(payloadBase64.replace(/-/g, '+').replace(/_/g, '/')))))
    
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
    binary += String.fromCharCode(bytes[i])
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