import type { H3Event } from 'h3'

export type OAuthProvider = 'github' | 'google' | 'apple' | 'cloudflare' | 'vercel'

interface OAuthConfig {
  clientId: string
  clientSecret: string
  redirectUri: string
}

interface ProviderEndpoints {
  authUrl: string
  tokenUrl: string
  userInfoUrl: string
  defaultScope: string
}

interface OAuthUserInfo {
  providerId: string
  username: string
  email: string | null
  nickname: string | null
  avatarUrl: string | null
  rawData: Record<string, unknown>
}

const PROVIDER_ENDPOINTS: Record<OAuthProvider, ProviderEndpoints> = {
  github: {
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    userInfoUrl: 'https://api.github.com/user',
    defaultScope: 'read:user user:email'
  },
  google: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    userInfoUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
    defaultScope: 'openid profile email'
  },
  apple: {
    authUrl: 'https://appleid.apple.com/auth/authorize',
    tokenUrl: 'https://appleid.apple.com/auth/token',
    userInfoUrl: 'https://appleid.apple.com/auth/userinfo',
    defaultScope: 'name email'
  },
  cloudflare: {
    authUrl: 'https://dash.cloudflare.com/oauth2/auth',
    tokenUrl: 'https://dash.cloudflare.com/oauth2/token',
    userInfoUrl: 'https://api.cloudflare.com/client/v4/user',
    defaultScope: 'user:read'
  },
  vercel: {
    authUrl: 'https://api.vercel.com/v2/oauth/authorize',
    tokenUrl: 'https://api.vercel.com/v2/oauth/access_token',
    userInfoUrl: 'https://api.vercel.com/v2/user',
    defaultScope: 'user:read'
  }
}

export function getProviderConfig(event: H3Event, provider: OAuthProvider): OAuthConfig {
  const config = useRuntimeConfig(event)
  const keyMap: Record<OAuthProvider, { id: string; secret: string }> = {
    github: { id: config.githubClientId, secret: config.githubClientSecret },
    google: { id: config.googleClientId, secret: config.googleClientSecret },
    apple: { id: config.appleClientId, secret: config.appleClientSecret },
    cloudflare: { id: config.cloudflareClientId, secret: config.cloudflareClientSecret },
    vercel: { id: config.vercelClientId, secret: config.vercelClientSecret }
  }
  const keys = keyMap[provider]
  const baseUrl = config.public.baseUrl || 'https://localhost:3000'
  return {
    clientId: keys.id,
    clientSecret: keys.secret,
    redirectUri: `${baseUrl}/api/auth/oauth/${provider}/callback`
  }
}

export function getProviderEndpoints(provider: OAuthProvider): ProviderEndpoints {
  return PROVIDER_ENDPOINTS[provider]
}

export function getAuthUrl(provider: OAuthProvider, state: string, scope?: string): string {
  const endpoints = PROVIDER_ENDPOINTS[provider]
  const effectiveScope = scope || endpoints.defaultScope
  // 对于 Apple，需要特殊处理 response_mode
  if (provider === 'apple') {
    return `${endpoints.authUrl}?response_type=code&response_mode=form_post&state=${state}&scope=${encodeURIComponent(effectiveScope)}`
  }
  return `${endpoints.authUrl}?response_type=code&state=${state}&scope=${encodeURIComponent(effectiveScope)}`
}

export async function exchangeCodeForToken(
  provider: OAuthProvider,
  code: string,
  redirectUri: string,
  clientId: string,
  clientSecret: string
): Promise<string> {
  const endpoints = PROVIDER_ENDPOINTS[provider]

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    client_secret: clientSecret
  })

  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Accept': 'application/json'
  }

  // GitHub 需要特殊的 Accept 头
  if (provider === 'github') {
    headers['Accept'] = 'application/json'
  }

  const res = await fetch(endpoints.tokenUrl, {
    method: 'POST',
    headers,
    body: body.toString()
  })

  const data = await res.json() as any

  if (data.error) {
    throw new Error(`OAuth token exchange failed: ${data.error_description || data.error}`)
  }

  return data.access_token
}

export async function fetchUserInfo(provider: OAuthProvider, accessToken: string): Promise<OAuthUserInfo> {
  const endpoints = PROVIDER_ENDPOINTS[provider]
  const headers: Record<string, string> = {
    'Authorization': `Bearer ${accessToken}`,
    'Accept': 'application/json'
  }

  const res = await fetch(endpoints.userInfoUrl, { headers })
  const data = await res.json() as any

  return normalizeUserInfo(provider, data)
}

function normalizeUserInfo(provider: OAuthProvider, data: any): OAuthUserInfo {
  switch (provider) {
    case 'github':
      return {
        providerId: String(data.id),
        username: data.login || `github_${data.id}`,
        email: data.email || null,
        nickname: data.name || data.login,
        avatarUrl: data.avatar_url || null,
        rawData: data
      }
    case 'google':
      return {
        providerId: data.id || data.sub,
        username: data.email ? data.email.split('@')[0] : `google_${data.sub}`,
        email: data.email || null,
        nickname: data.name || null,
        avatarUrl: data.picture || null,
        rawData: data
      }
    case 'apple':
      // Apple 返回的 userinfo 中 email/name 仅在首次授权时返回
      return {
        providerId: data.sub,
        username: data.email ? data.email.split('@')[0] : `apple_${data.sub}`,
        email: data.email || null,
        nickname: data.name || null,
        avatarUrl: null,
        rawData: data
      }
    case 'cloudflare':
      return {
        providerId: data.result?.id || data.id,
        username: data.result?.email ? data.result.email.split('@')[0] : `cloudflare_${data.result?.id}`,
        email: data.result?.email || null,
        nickname: data.result?.username || null,
        avatarUrl: null,
        rawData: data
      }
    case 'vercel':
      return {
        providerId: data.user?.id || data.id,
        username: data.user?.username || data.user?.email?.split('@')[0] || `vercel_${data.user?.id}`,
        email: data.user?.email || null,
        nickname: data.user?.name || null,
        avatarUrl: data.user?.avatar || null,
        rawData: data
      }
    default:
      throw new Error(`Unknown provider: ${provider}`)
  }
}