import type { H3Event } from 'h3'
import { eq, and } from 'drizzle-orm'
import { providerCredentials } from '../../drizzle/schema'
import { useDB } from './db'
import { decryptObject } from './encryption'

interface SendSmsResult {
  success: boolean
  error?: string
}

/**
 * 从 providerCredentials 表读取已启用的短信服务商凭据（解密后使用）
 * 明文仅在此函数作用域内存在，函数返回后随 GC 回收
 */
const getSmsCredential = async (event: H3Event): Promise<any | null> => {
  const db = useDB(event)
  const rows = await db.select().from(providerCredentials).where(
    and(eq(providerCredentials.providerType, 'sms'), eq(providerCredentials.enabled, 1))
  ).limit(1)

  if (rows.length === 0) return null

  try {
    return await decryptObject(event, rows[0]!.encryptedCredential)
  } catch (err: any) {
    console.error('Failed to decrypt SMS credential:', err?.message)
    return null
  }
}

/**
 * RFC 3986 URL 编码（Aliyun 签名要求）
 * encodeURIComponent 不编码 !'()*，需要手动处理
 */
const rfc3986Encode = (str: string): string => {
  return encodeURIComponent(str)
    .replace(/!/g, '%21')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/\*/g, '%2A')
}

/**
 * 生成 Aliyun RPC API 签名
 * 签名算法：HMAC-SHA1(StringToSign, AccessKeySecret + "&")
 * StringToSign = HTTPMethod + "&" + percent_encode("/") + "&" + percent_encode(CanonicalizedQueryString)
 */
const signAliyunRequest = async (
  params: Record<string, string>,
  accessKeySecret: string,
  method: string = 'GET'
): Promise<string> => {
  // 1. 按参数名字典序排序
  const sortedKeys = Object.keys(params).sort() as string[]
  // 2. 构造规范化查询字符串
  const canonicalized = sortedKeys
    .map(key => `${rfc3986Encode(key)}=${rfc3986Encode(params[key]!)}`)
    .join('&')
  // 3. 构造待签名字符串
  const stringToSign = `${method}&${rfc3986Encode('/')}&${rfc3986Encode(canonicalized)}`
  // 4. HMAC-SHA1 签名
  const encoder = new TextEncoder()
  const keyData = encoder.encode(`${accessKeySecret}&`)
  const key = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(stringToSign))
  // 5. Base64 编码
  const sigBytes = new Uint8Array(signature as ArrayBuffer)
  let binary = ''
  for (let i = 0; i < sigBytes.length; i++) {
    binary += String.fromCharCode(sigBytes[i]!)
  }
  return btoa(binary)
}

/**
 * 通过阿里云短信 API 发送验证码
 */
const sendViaAliyun = async (credential: any, phone: string, code: string): Promise<SendSmsResult> => {
  const { accessKeyId, accessKeySecret, signName, templateCode } = credential

  if (!accessKeyId || !accessKeySecret || !signName || !templateCode) {
    return { success: false, error: '阿里云短信配置不完整（需要 accessKeyId, accessKeySecret, signName, templateCode）' }
  }

  const params: Record<string, string> = {
    Action: 'SendSms',
    Version: '2017-05-25',
    Format: 'JSON',
    AccessKeyId: accessKeyId,
    SignatureMethod: 'HMAC-SHA1',
    SignatureVersion: '1.0',
    SignatureNonce: crypto.randomUUID(),
    Timestamp: new Date().toISOString(),
    PhoneNumbers: phone,
    SignName: signName,
    TemplateCode: templateCode,
    TemplateParam: JSON.stringify({ code })
  }

  const signature = await signAliyunRequest(params, accessKeySecret)
  params.Signature = signature

  const queryString = Object.entries(params)
    .map(([k, v]) => `${rfc3986Encode(k)}=${rfc3986Encode(v)}`)
    .join('&')

  try {
    const response = await fetch(`https://dysmsapi.aliyuncs.com/?${queryString}`, {
      method: 'GET'
    })
    const data: any = await response.json()

    if (data.Code !== 'OK') {
      return { success: false, error: `阿里云短信发送失败: ${data.Message || data.Code}` }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: `阿里云短信请求异常: ${err?.message || err}` }
  }
}

/**
 * 通过通用 HTTP 接口发送验证码
 * 凭据 JSON 格式: { provider: "http", apiUrl, method, headers, bodyTemplate }
 * bodyTemplate 中 {{phone}} 和 {{code}} 会被替换
 */
const sendViaHttp = async (credential: any, phone: string, code: string): Promise<SendSmsResult> => {
  const { apiUrl, method = 'POST', headers = {}, bodyTemplate } = credential

  if (!apiUrl) {
    return { success: false, error: 'HTTP 短信配置缺少 apiUrl' }
  }

  const body = (bodyTemplate || '{"phone":"{{phone}}","code":"{{code}}"}')
    .replace(/\{\{phone\}\}/g, phone)
    .replace(/\{\{code\}\}/g, code)

  try {
    const response = await fetch(apiUrl, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body
    })

    if (!response.ok) {
      const errorText = await response.text()
      return { success: false, error: `HTTP 短信服务返回错误 (${response.status}): ${errorText}` }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: `HTTP 短信请求异常: ${err?.message || err}` }
  }
}

/**
 * 发送短信验证码
 * 从 providerCredentials 表读取已启用的短信凭据，解密后调用对应服务商 API
 * 使用后明文随函数返回被 GC 回收，不会持久化
 */
export const sendSmsCode = async (event: H3Event, phone: string, code: string): Promise<SendSmsResult> => {
  const credential = await getSmsCredential(event)

  if (!credential) {
    return { success: false, error: '短信服务未配置，请在管理后台添加短信服务商凭据' }
  }

  const provider = credential.provider || 'http'

  switch (provider) {
    case 'aliyun':
      return sendViaAliyun(credential, phone, code)
    case 'http':
    case 'generic':
      return sendViaHttp(credential, phone, code)
    default:
      return { success: false, error: `不支持的短信服务商: ${provider}` }
  }
}

/**
 * 检查短信服务是否已配置
 */
export const isSmsConfigured = async (event: H3Event): Promise<boolean> => {
  const credential = await getSmsCredential(event)
  return credential !== null
}
