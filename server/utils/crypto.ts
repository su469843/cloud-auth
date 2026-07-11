// PBKDF2 迭代次数。
// OWASP 2023 推荐 PBKDF2-SHA256 至少 600000 次，
// 但 Cloudflare Workers CPU 时间限制严格（免费版 ~100ms），600000 次会超时导致 Worker 被 kill。
// 此处折中为 210000 次，仍显著高于 OWASP 2017 的 100000 次建议，
// 且验证时 verifyPassword 会动态读取哈希中的迭代次数，旧哈希仍可校验。
const PBKDF2_ITERATIONS = 210000

// API Secret（client secret 等）仅需防数据库泄露明文泄漏，
// 原始值已是高熵随机字符串（UUID），无需高强度 PBKDF2，降低迭代避免 Worker 超时。
const SECRET_ITERATIONS = 10000
// 密码最大长度上限，防止超长密码造成内存/CPU 压力（DoS）
const MAX_PASSWORD_LENGTH = 128

const generateUUID = (): string => {
  return crypto.randomUUID()
}

// 纯 Web API 实现，不依赖 Node.js Buffer
const toBase64 = (bytes: Uint8Array): string => {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary)
}

const fromBase64 = (base64: string): Uint8Array => {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

// 恒定时间比较，避免时序侧信道
export const constantTimeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false
  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return result === 0
}

export const hashPassword = async (password: string): Promise<string> => {
  const encoder = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(16))

  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(password),
    { name: 'PBKDF2' }, false, ['deriveBits']
  )

  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    key, 256
  )

  const hash = toBase64(new Uint8Array(derivedBits))
  const saltBase64 = toBase64(salt)

  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${saltBase64}$${hash}`
}

export const hashSecret = async (secret: string): Promise<string> => {
  const encoder = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(16))

  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret),
    { name: 'PBKDF2' }, false, ['deriveBits']
  )

  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: SECRET_ITERATIONS, hash: 'SHA-256' },
    key, 256
  )

  const hash = toBase64(new Uint8Array(derivedBits))
  const saltBase64 = toBase64(salt)

  return `pbkdf2_sha256$${SECRET_ITERATIONS}$${saltBase64}$${hash}`
}

export const verifyPassword = async (password: string, storedHash: string): Promise<boolean> => {
  const parts = storedHash.split('$')
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') {
    return false
  }

  // 显式指定 radix 并校验，避免损坏的哈希导致 NaN 抛错
  const iterations = parseInt(parts[1]!, 10)
  if (!Number.isFinite(iterations) || iterations <= 0) {
    return false
  }
  const salt = fromBase64(parts[2]!)
  const expectedHash = parts[3]!

  const encoder = new TextEncoder()

  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(password),
    { name: 'PBKDF2' }, false, ['deriveBits']
  )

  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt as Uint8Array<ArrayBuffer>, iterations, hash: 'SHA-256' },
    key, 256
  ) as ArrayBuffer

  const computedHash = toBase64(new Uint8Array(derivedBits))
  // 恒定时间比较，防止时序攻击
  return constantTimeEqual(computedHash, expectedHash)
}

// 校验密码长度上限，防止 DoS
export const isPasswordTooLong = (password: string): boolean => {
  return typeof password === 'string' && password.length > MAX_PASSWORD_LENGTH
}

export const generateId = (): string => {
  return generateUUID().replace(/-/g, '')
}

export const generateCode = (): string => {
  return generateUUID().replace(/-/g, '') + Date.now().toString(36)
}

// 生成指定位数的数字验证码（使用 Web Crypto API，拒绝采样消除模偏置）
export const generateNumericCode = (length: number = 6): string => {
  const max = 256 - (256 % 10) // 250，丢弃 >= max 的字节以消除模偏置
  let code = ''
  while (code.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(1))) {
      if (byte < max) {
        code += (byte % 10).toString()
      }
    }
  }
  return code
}

export const generateToken = (): string => {
  return generateUUID().replace(/-/g, '') + generateUUID().replace(/-/g, '')
}
