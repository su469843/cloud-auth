import type { H3Event } from 'h3'
import { oauthProviderConfigs } from '../../drizzle/schema'
import { useDB } from './db'
import { decryptObject } from './encryption'
import { getTemplate, getNestedValue, PROVIDER_TEMPLATES, type PlatformConfig, type ProviderTemplate } from './provider-registry'
import { eq } from 'drizzle-orm'

// ============================================================
// 类型定义（保持向后兼容）
// ============================================================

export type ProviderKey = string
export type OAuthProvider = ProviderKey

export interface ProviderConfig {
  providerKey: string
  providerName: string
  clientId: string
  clientSecret: string
  enabled: boolean
  config: Record<string, unknown> | null
}

interface OAuthUserInfo {
  providerId: string
  username: string
  email: string | null
  nickname: string | null
  avatarUrl: string | null
  rawData: Record<string, unknown>
}

// 模块级缓存：某些 provider（微信/QQ）在 token 阶段返回 openid，userinfo 阶段需要
const extraCache = new Map<string, { openid?: string; token?: string }>()

function cacheExtra(key: string, data: { openid?: string; token?: string }) {
  extraCache.set(key, data)
  setTimeout(() => extraCache.delete(key), 30000)
}

function getCachedExtra(key: string) {
  const data = extraCache.get(key)
  extraCache.delete(key)
  return data
}

// ============================================================
// 从数据库读取并解密配置
// ============================================================

/**
 * 从数据库读取 provider 的 Web 端配置（解密后）
 * 返回 { template, platformConfig, redirectUri }
 */
async function getResolvedConfig(event: H3Event, provider: string) {
  const template = getTemplate(provider)
  if (!template) {
    throw new Error(`未知的 provider: ${provider}`)
  }

  const db = useDB(event)
  const rows = await db.select().from(oauthProviderConfigs)
    .where(eq(oauthProviderConfigs.providerKey, provider))
    .limit(1)

  if (rows.length === 0 || !rows[0]?.webConfig) {
    throw new Error(`${provider} 未配置 Web 端 OAuth`)
  }

  const platformConfig = await decryptObject<PlatformConfig>(event, rows[0]!.webConfig)

  return { template, platformConfig, dbConfig: rows[0]! }
}

// ============================================================
// 公共 API
// ============================================================

/**
 * 获取所有内置 provider 的 key 列表（向后兼容）
 */
export function getAllProviderKeys(): string[] {
  return PROVIDER_TEMPLATES.map(t => t.key)
}

/**
 * 获取所有在数据库中启用的 provider 列表（向后兼容）
 */
export async function getEnabledProviders(event: H3Event): Promise<string[]> {
  const db = useDB(event)
  const { eq } = await import('drizzle-orm')
  const rows = await db.select().from(oauthProviderConfigs).where(eq(oauthProviderConfigs.enabled, 1))
  return rows
    .filter(r => r.webConfig || r.mobileConfig)
    .map(r => r.providerKey)
}

/**
 * 从数据库获取 provider 配置（兼容旧 API）
 * 返回 { clientId, clientSecret, redirectUri }
 */
export async function getProviderConfig(event: H3Event, provider: string): Promise<{ clientId: string; clientSecret: string; redirectUri: string }> {
  const { template, platformConfig } = await getResolvedConfig(event, provider)
  const config = useRuntimeConfig(event)
  const baseUrl = config.public.baseUrl || 'https://localhost:3000'

  return {
    clientId: platformConfig.clientId,
    clientSecret: platformConfig.clientSecret,
    redirectUri: platformConfig.redirectUri || `${baseUrl}/api/auth/oauth/${provider}/callback`
  }
}

/**
 * 获取授权 URL（动态配置驱动）
 */
export function getAuthUrl(provider: string, state: string, scope?: string, redirectUri?: string, clientId?: string): string {
  const template = getTemplate(provider)
  if (!template) throw new Error(`未知的 provider: ${provider}`)

  const authUrl = template.defaultAuthUrl
  const clientIdParam = template.clientIdParam || 'client_id'
  const scopes = scope || template.defaultScopes

  const params = new URLSearchParams({
    response_type: template.defaultResponseType,
    state,
    scope: scopes
  })
  if (clientId) params.set(clientIdParam, clientId)
  if (redirectUri) params.set('redirect_uri', redirectUri)

  // Apple 特殊处理：需要 response_mode
  if (provider === 'apple') {
    params.set('response_mode', 'form_post')
  }

  // 微信特殊处理
  if (provider === 'wechat') {
    return `${authUrl}?${params.toString()}#wechat_redirect`
  }

  return `${authUrl}?${params.toString()}`
}

/**
 * 交换授权码获取 access_token（动态配置驱动）
 * 支持 client_secret_post / client_secret_basic / none(PKCE)
 */
export async function exchangeCodeForToken(
  provider: string,
  code: string,
  redirectUri: string,
  clientId: string,
  clientSecret: string
): Promise<string> {
  const template = getTemplate(provider)
  if (!template) throw new Error(`未知的 provider: ${provider}`)

  const tokenUrl = template.defaultTokenUrl

  // 根据模板默认的 tokenAuthMethod 决定如何发送凭据
  const authMethod = template.defaultTokenAuthMethod

  let res: Response

  if (authMethod === 'client_secret_basic') {
    // Basic Auth: Base64(client_id:client_secret)
    const basic = btoa(`${clientId}:${clientSecret}`)
    const headers: Record<string, string> = {
      'Authorization': `Basic ${basic}`,
      'Accept': 'application/json'
    }

    // TikTok 和某些 provider 使用 JSON body
    if (provider === 'tiktok') {
      headers['Content-Type'] = 'application/json'
      const body = JSON.stringify({
        client_key: clientId,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri
      })
      res = await fetch(tokenUrl, { method: 'POST', headers, body })
    } else {
      const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri })
      res = await fetch(tokenUrl, { method: 'POST', headers, body: body.toString() })
    }
  } else if (authMethod === 'none') {
    // PKCE 模式，无 secret
    const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: clientId })
    res = await fetch(tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' }, body: body.toString() })
  } else {
    // client_secret_post（默认）
    // 微信/QQ 使用 GET + query params
    if (provider === 'wechat') {
      const url = `${tokenUrl}?appid=${encodeURIComponent(clientId)}&secret=${encodeURIComponent(clientSecret)}&code=${encodeURIComponent(code)}&grant_type=authorization_code`
      res = await fetch(url, { headers: { Accept: 'application/json' } })
    } else if (provider === 'qq') {
      const url = `${tokenUrl}?grant_type=authorization_code&client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}&code=${encodeURIComponent(code)}&redirect_uri=${encodeURIComponent(redirectUri)}&fmt=json`
      res = await fetch(url, { headers: { Accept: 'application/json' } })
    } else if (provider === 'dingtalk') {
      const body = JSON.stringify({ grantType: 'authorization_code', code, redirectUri, clientId, clientSecret })
      res = await fetch(tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body })
    } else if (provider === 'feishu') {
      const body = JSON.stringify({ grant_type: 'authorization_code', code, redirect_uri: redirectUri })
      res = await fetch(tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body })
    } else {
      // 标准 OAuth 2.0
      const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, client_id: clientId, client_secret: clientSecret })
      res = await fetch(tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' }, body: body.toString() })
    }
  }

  if (!res.ok) throw new Error(`${template.name} token exchange failed: HTTP ${res.status}`)
  const data = await res.json() as any

  // 错误处理（各 provider 格式不同）
  const errorMsg = data.error_description || data.error || data.errmsg || data.message
  const accessToken = data.access_token || data.accessToken || data.data?.access_token
  if (!accessToken) throw new Error(`${template.name} token exchange failed: ${errorMsg || 'no access_token'}`)

  // 微信/QQ 缓存 openid
  if (provider === 'wechat' && data.openid) {
    cacheExtra(accessToken, { openid: data.openid })
  }
  if (provider === 'qq') {
    cacheExtra(accessToken, { token: accessToken })
  }

  return accessToken
}

/**
 * 获取用户信息（动态配置 + 字段映射驱动）
 */
export async function fetchUserInfo(provider: string, accessToken: string, clientId?: string): Promise<OAuthUserInfo> {
  const template = getTemplate(provider)
  if (!template) throw new Error(`未知的 provider: ${provider}`)

  const userinfoUrl = template.defaultUserinfoUrl
  const mapping = template.userInfoMapping || {}

  let data: any

  if (provider === 'wechat') {
    // 微信需要 openid
    const extra = getCachedExtra(accessToken)
    const openid = extra?.openid
    if (!openid) throw new Error('WeChat fetch userinfo failed: missing openid')
    const url = `${userinfoUrl}?access_token=${encodeURIComponent(accessToken)}&openid=${encodeURIComponent(openid)}`
    const res = await fetch(url, { headers: { Accept: 'application/json' } })
    if (!res.ok) throw new Error(`WeChat fetch userinfo failed: HTTP ${res.status}`)
    data = await res.json()
    if (data.errcode) throw new Error(`WeChat fetch userinfo failed: ${data.errmsg}`)
  } else if (provider === 'qq') {
    // QQ 需要先获取 openid
    const meUrl = `https://graph.qq.com/oauth2.0/me?access_token=${encodeURIComponent(accessToken)}&fmt=json`
    const meRes = await fetch(meUrl, { headers: { Accept: 'application/json' } })
    if (!meRes.ok) throw new Error(`QQ fetch openid failed: HTTP ${meRes.status}`)
    const meData = await meRes.json()
    if (meData.error) throw new Error(`QQ fetch openid failed: ${meData.error_description || meData.error}`)
    const openid = meData.openid
    if (!openid) throw new Error('QQ fetch openid failed: no openid')
    const oauthConsumerKey = clientId || meData.client_id
    const infoUrl = `${userinfoUrl}?access_token=${encodeURIComponent(accessToken)}&oauth_consumer_key=${encodeURIComponent(oauthConsumerKey)}&openid=${encodeURIComponent(openid)}`
    const infoRes = await fetch(infoUrl, { headers: { Accept: 'application/json' } })
    if (!infoRes.ok) throw new Error(`QQ fetch userinfo failed: HTTP ${infoRes.status}`)
    data = await infoRes.json()
    if (data.ret !== 0) throw new Error(`QQ fetch userinfo failed: ${data.msg}`)
    data.openid = openid
  } else if (provider === 'dingtalk') {
    // 钉钉使用自定义 header
    const res = await fetch(userinfoUrl, {
      headers: { 'x-acs-dingtalk-access-token': accessToken, Accept: 'application/json' }
    })
    if (!res.ok) throw new Error(`DingTalk fetch userinfo failed: HTTP ${res.status}`)
    data = await res.json()
  } else if (provider === 'feishu') {
    const res = await fetch(userinfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' }
    })
    if (!res.ok) throw new Error(`Feishu fetch userinfo failed: HTTP ${res.status}`)
    data = await res.json()
    if (data.code !== 0 || !data.data) throw new Error(`Feishu fetch userinfo failed: ${data.msg}`)
    // 飞书的用户信息在 data.data 中，mapping 已经包含 data. 前缀
  } else {
    // 标准 Bearer token
    const res = await fetch(userinfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' }
    })
    if (!res.ok) throw new Error(`${template.name} fetch userinfo failed: HTTP ${res.status}`)
    data = await res.json()
    // Cloudflare 返回 { result: {...} }
    if (provider === 'cloudflare' && data.result) {
      // mapping 已经处理了 result. 前缀
    }
  }

  // 使用字段映射提取用户信息
  const providerId = getNestedValue(data, mapping.id || 'id')
  const username = getNestedValue(data, mapping.username || 'username')
  const email = mapping.email ? getNestedValue(data, mapping.email) : null
  const nickname = getNestedValue(data, mapping.name || mapping.username || 'name')
  const avatarUrl = mapping.avatar ? getNestedValue(data, mapping.avatar) : null

  if (!providerId) throw new Error(`${template.name} fetch userinfo failed: missing ID field (${mapping.id})`)

  return {
    providerId: String(providerId),
    username: username || email?.split('@')[0] || `${provider}_${providerId}`,
    email: email || null,
    nickname: nickname || username || null,
    avatarUrl: avatarUrl || null,
    rawData: data
  }
}

// ============================================================
// 向后兼容的废弃函数（不再使用，但保留导出避免编译错误）
// ============================================================

export function getProvider(_providerKey: string): undefined { return undefined }

export async function getAllProviderConfigs(event: H3Event): Promise<ProviderConfig[]> {
  const db = useDB(event)
  const rows = await db.select().from(oauthProviderConfigs)
  const dbMap = new Map(rows.map(r => [r.providerKey, r]))

  return PROVIDER_TEMPLATES.map(t => {
    const dbConfig = dbMap.get(t.key)
    return {
      providerKey: t.key,
      providerName: t.name,
      clientId: '',
      clientSecret: '',
      enabled: dbConfig?.enabled === 1,
      config: null
    }
  })
}
