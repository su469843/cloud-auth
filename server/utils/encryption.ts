import type { H3Event } from 'h3'

/**
 * AES-GCM 加密工具
 *
 * 用于加密存储邮件/短信服务商的 API 密钥。
 * 加密密钥从 ENCRYPTION_KEY 环境变量通过 HKDF-SHA256 派生，
 * 确保即使 D1 数据库泄露，密钥也无法被解密。
 *
 * 使用流程：
 * 1. 管理员设置凭据 → encryptData() 加密 → 存入 D1 provider_credentials 表
 * 2. 发送邮件/短信时 → 从 D1 读取加密凭据 → decryptData() 解密 → 使用后明文随函数返回被 GC
 */

const encoder = new TextEncoder()
const decoder = new TextDecoder()

/**
 * 从 ENCRYPTION_KEY 派生 AES-256 加密密钥
 * 使用 HKDF-SHA256 进行密钥派生，每次派生结果一致
 */
const deriveKey = async (encryptionKey: string): Promise<CryptoKey> => {
  if (!encryptionKey || encryptionKey.length < 16) {
    throw createError({
      statusCode: 500,
      message: 'ENCRYPTION_KEY 未配置或长度不足（至少 16 字符）'
    })
  }

  // 原始密钥材料
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(encryptionKey),
    { name: 'HKDF' },
    false,
    ['deriveKey']
  )

  // 通过 HKDF 派生 AES-256 密钥
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode('cloud-auth-credential-encryption-v1'), // 固定 salt，确保派生结果一致
      info: encoder.encode('aes-256-gcm')
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

/**
 * 从事件上下文获取 ENCRYPTION_KEY
 * Cloudflare Pages secret 会出现在 event.context.cloudflare.env 中
 * runtimeConfig 作为兜底（本地开发时通过 .env 注入）
 */
const getEncryptionKey = (event: H3Event): string => {
  // 优先从 Cloudflare env 读取（Pages secret 的实际位置）
  const cfEnv = (event.context as any)?.cloudflare?.env || {}
  const fromCf = cfEnv.ENCRYPTION_KEY
  if (fromCf && typeof fromCf === 'string') return fromCf

  // 兜底：从 runtimeConfig 读取（本地开发）
  const config = useRuntimeConfig(event)
  return config.encryptionKey || ''
}

/**
 * 加密数据
 * 返回格式: base64(iv:ciphertext)
 * IV（初始化向量）每次加密随机生成，与密文一起存储
 */
export const encryptData = async (event: H3Event, plaintext: string): Promise<string> => {
  const key = await deriveKey(getEncryptionKey(event))

  // 每次加密生成随机 IV（12 字节，AES-GCM 推荐）
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plaintextBytes = encoder.encode(plaintext)

  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintextBytes
  )

  // 将 IV 和密文拼接后 base64 编码
  const combined = new Uint8Array(iv.length + ciphertext.byteLength)
  combined.set(iv, 0)
  combined.set(new Uint8Array(ciphertext), iv.length)

  return toBase64(combined)
}

/**
 * 解密数据
 * 输入格式: base64(iv:ciphertext)
 */
export const decryptData = async (event: H3Event, encrypted: string): Promise<string> => {
  const key = await deriveKey(getEncryptionKey(event))

  const combined = fromBase64(encrypted)
  // 前 12 字节为 IV，其余为密文
  const iv = combined.slice(0, 12)
  const ciphertext = combined.slice(12)

  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  )

  return decoder.decode(plaintext)
}

/**
 * 加密对象（先 JSON 序列化再加密）
 */
export const encryptObject = async (event: H3Event, obj: unknown): Promise<string> => {
  return encryptData(event, JSON.stringify(obj))
}

/**
 * 解密并反序列化为对象
 */
export const decryptObject = async <T = unknown>(event: H3Event, encrypted: string): Promise<T> => {
  const json = await decryptData(event, encrypted)
  return JSON.parse(json) as T
}

// Base64 编解码（兼容 Cloudflare Workers 环境）
const toBase64 = (bytes: Uint8Array): string => {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!)
  }
  return btoa(binary)
}

const fromBase64 = (str: string): Uint8Array => {
  const binary = atob(str)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}
