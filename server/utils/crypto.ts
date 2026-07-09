const generateUUID = (): string => {
  return crypto.randomUUID()
}

// 纯 Web API 实现，不依赖 Node.js Buffer
const toBase64 = (bytes: Uint8Array): string => {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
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

export const hashPassword = async (password: string): Promise<string> => {
  const encoder = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(password),
    { name: 'PBKDF2' }, false, ['deriveBits']
  )
  
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 10000, hash: 'SHA-256' },
    key, 256
  )
  
  const hash = toBase64(new Uint8Array(derivedBits))
  const saltBase64 = toBase64(salt)
  
  return `pbkdf2_sha256$10000$${saltBase64}$${hash}`
}

export const verifyPassword = async (password: string, storedHash: string): Promise<boolean> => {
  const parts = storedHash.split('$')
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') {
    return false
  }
  
  const iterations = parseInt(parts[1])
  const salt = fromBase64(parts[2])
  const expectedHash = parts[3]
  
  const encoder = new TextEncoder()
  
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(password),
    { name: 'PBKDF2' }, false, ['deriveBits']
  )
  
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    key, 256
  )
  
  const computedHash = toBase64(new Uint8Array(derivedBits))
  return computedHash === expectedHash
}

export const generateId = (): string => {
  return generateUUID().replace(/-/g, '')
}

export const generateCode = (): string => {
  return generateUUID().replace(/-/g, '') + Date.now().toString(36)
}

export const generateToken = (): string => {
  return generateUUID().replace(/-/g, '') + generateUUID().replace(/-/g, '')
}