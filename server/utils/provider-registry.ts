/**
 * OAuth Provider 模板注册表
 *
 * 每个 provider 的元信息（图标、名称、是否支持 Web/Mobile、默认 OAuth 端点等）
 * 这里只定义"模板"，实际配置（clientId/secret 等）存储在数据库 oauth_provider_configs 表中
 *
 * 对标 Authing 的社会化登录配置设计
 */

// ============================================================
// 类型定义
// ============================================================

/** OAuth 令牌验证方法（RFC 6749 Section 2.3.1） */
export type TokenAuthMethod =
  | 'client_secret_post'   // client_id/client_secret 放在 body 中
  | 'client_secret_basic'  // 放在 Authorization: Basic header 中
  | 'none'                 // PKCE 模式，无 secret（移动端推荐）

/** OAuth 响应类型 */
export type ResponseType = 'code' | 'token' | 'id_token'

/** OAuth 授权方式（grant_type） */
export type GrantType = 'authorization_code' | 'implicit' | 'client_credentials'

/** Provider 分类 */
export type ProviderCategory = 'international' | 'domestic'

/** 平台配置（Web 或 Mobile） */
export interface PlatformConfig {
  clientId: string
  clientSecret: string       // 明文，仅在内存中；存储时加密
  redirectUri: string        // 留空则使用系统默认
  responseType: ResponseType
  grantType: GrantType
  tokenAuthMethod: TokenAuthMethod
  scopes: string             // 空格分隔的 scope 列表
  // 高级自定义（留空则使用模板默认端点）
  authUrl?: string
  tokenUrl?: string
  userinfoUrl?: string
  // 额外参数（JSON），如微信需要 appid 而非 client_id
  extraAuthParams?: Record<string, string>
}

/** Provider 模板（内置定义） */
export interface ProviderTemplate {
  key: string                // 'github', 'google', 'tiktok' 等
  name: string               // 显示名称
  icon: string               // SVG path
  color: string              // 品牌主色（用于渐变背景）
  category: ProviderCategory
  supportsWeb: boolean
  supportsMobile: boolean
  // 默认 OAuth 端点
  defaultAuthUrl: string
  defaultTokenUrl: string
  defaultUserinfoUrl: string
  defaultScopes: string
  defaultResponseType: ResponseType
  defaultGrantType: GrantType
  defaultTokenAuthMethod: TokenAuthMethod
  // 配置文档链接
  docsUrl: string
  // 特殊标记：某些 provider 使用非标准参数名
  clientIdParam?: string     // 默认 'client_id'，微信用 'appid'
  // 用户信息字段映射（某些 provider 返回非标准字段）
  userInfoMapping?: {
    id?: string              // 用户 ID 字段路径，如 'user.uid'
    username?: string
    email?: string
    name?: string
    avatar?: string
  }
}

// ============================================================
// 内置 Provider 模板
// ============================================================

export const PROVIDER_TEMPLATES: ProviderTemplate[] = [
  // --- 国际 ---
  {
    key: 'github',
    name: 'GitHub',
    icon: 'M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z',
    color: '#24292e',
    category: 'international',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://github.com/login/oauth/authorize',
    defaultTokenUrl: 'https://github.com/login/oauth/access_token',
    defaultUserinfoUrl: 'https://api.github.com/user',
    defaultScopes: 'read:user user:email',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://docs.github.com/developers/apps/building-oauth-apps/creating-an-oauth-app',
    userInfoMapping: { id: 'id', username: 'login', email: 'email', name: 'name', avatar: 'avatar_url' }
  },
  {
    key: 'google',
    name: 'Google',
    icon: 'M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z',
    color: '#4285f4',
    category: 'international',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    defaultTokenUrl: 'https://oauth2.googleapis.com/token',
    defaultUserinfoUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
    defaultScopes: 'openid profile email',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://console.cloud.google.com/apis/credentials',
    userInfoMapping: { id: 'id', username: 'email', email: 'email', name: 'name', avatar: 'picture' }
  },
  {
    key: 'apple',
    name: 'Apple',
    icon: 'M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z',
    color: '#000000',
    category: 'international',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://appleid.apple.com/auth/authorize',
    defaultTokenUrl: 'https://appleid.apple.com/auth/token',
    defaultUserinfoUrl: 'https://appleid.apple.com/auth/userinfo',
    defaultScopes: 'name email',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://developer.apple.com/sign-in-with-apple/',
    // Apple 需要 response_mode= form_post
    extraAuthParams: undefined,
    userInfoMapping: { id: 'sub', username: 'email', email: 'email', name: 'name' }
  },
  {
    key: 'cloudflare',
    name: 'Cloudflare',
    icon: 'M16.5 8.5c.5-.5 1.5-1 2.5-1 2 0 3.5 1.5 3.5 3.5s-1.5 3.5-3.5 3.5H18l-3 3.5-3-3.5H8.5C6.5 14.5 5 13 5 11s1.5-3.5 3.5-3.5c1 0 2 .5 2.5 1l1 2.5 2-4.5 2.5 2z',
    color: '#f38020',
    category: 'international',
    supportsWeb: true,
    supportsMobile: false,
    defaultAuthUrl: 'https://dash.cloudflare.com/oauth2/auth',
    defaultTokenUrl: 'https://dash.cloudflare.com/oauth2/token',
    defaultUserinfoUrl: 'https://api.cloudflare.com/client/v4/user',
    defaultScopes: 'user:read',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://developers.cloudflare.com/fundamentals/api/get-started/create-app/',
    userInfoMapping: { id: 'result.id', username: 'result.email', email: 'result.email', name: 'result.username' }
  },
  {
    key: 'vercel',
    name: 'Vercel',
    icon: 'M12 1L21 18H3L12 1z',
    color: '#000000',
    category: 'international',
    supportsWeb: true,
    supportsMobile: false,
    defaultAuthUrl: 'https://api.vercel.com/v2/oauth/authorize',
    defaultTokenUrl: 'https://api.vercel.com/v2/oauth/access_token',
    defaultUserinfoUrl: 'https://api.vercel.com/v2/user',
    defaultScopes: 'user:read',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://vercel.com/dashboard/integrations/console',
    userInfoMapping: { id: 'user.uid', username: 'user.username', email: 'user.email', name: 'user.name', avatar: 'user.avatar' }
  },
  {
    key: 'microsoft',
    name: 'Microsoft',
    icon: 'M0 3.449L9.75 2.1v9.45H0V3.449zm10.95-1.5L24 0v11.4H10.95V1.449zM0 12.6h9.75v9.45L0 20.699V12.6zm10.95 0H24V24l-12.9-1.841V12.6z',
    color: '#00a4ef',
    category: 'international',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
    defaultTokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    defaultUserinfoUrl: 'https://graph.microsoft.com/v1.0/me',
    defaultScopes: 'openid profile email User.Read',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://entra.microsoft.com/',
    userInfoMapping: { id: 'id', username: 'userPrincipalName', email: 'mail', name: 'displayName' }
  },
  {
    key: 'gitlab',
    name: 'GitLab',
    icon: 'M23.955 13.587l-1.347-4.449a.701.701 0 00-.47-.47L17.689 7.32a.704.704 0 00-.752.198l-2.626 2.862a13.623 13.623 0 014.591 4.589l5.592-2.402a.701.701 0 00.461-.38zM13.323 12.517l-2.626-2.862a.704.704 0 00-.752-.198l-4.449 1.348a.701.701 0 00-.47.47L3.68 13.724a.701.701 0 00.255.768l3.59 2.759a13.623 13.623 0 015.798-4.734z M3.925 18.155a.701.701 0 00.255.768l3.59 2.759a13.623 13.623 0 015.798-4.734l-1.347-4.449a.701.701 0 00-.47-.47L7.292 9.781a.704.704 0 00-.752.198l-2.626 2.862a13.623 13.623 0 014.591 4.589l-2.626-2.862z',
    color: '#fc6d26',
    category: 'international',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://gitlab.com/oauth/authorize',
    defaultTokenUrl: 'https://gitlab.com/oauth/token',
    defaultUserinfoUrl: 'https://gitlab.com/api/v4/user',
    defaultScopes: 'read_user',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://gitlab.com/-/profile/applications',
    userInfoMapping: { id: 'id', username: 'username', email: 'email', name: 'name', avatar: 'avatar_url' }
  },
  {
    key: 'tiktok',
    name: 'TikTok',
    icon: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.95-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.35-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.06.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
    color: '#000000',
    category: 'international',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://www.tiktok.com/auth/authorize/',
    defaultTokenUrl: 'https://open.tiktokapis.com/v2/oauth/token/',
    defaultUserinfoUrl: 'https://open.tiktokapis.com/v2/user/info/',
    defaultScopes: 'user.info.basic',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_basic',
    docsUrl: 'https://developers.tiktok.com/doc/login-kit-web/',
    userInfoMapping: { id: 'data.open_id', username: 'data.display_name', avatar: 'data.avatar_url' }
  },
  {
    key: 'discord',
    name: 'Discord',
    icon: 'M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z',
    color: '#5865f2',
    category: 'international',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://discord.com/api/oauth2/authorize',
    defaultTokenUrl: 'https://discord.com/api/oauth2/token',
    defaultUserinfoUrl: 'https://discord.com/api/users/@me',
    defaultScopes: 'identify email',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://discord.com/developers/applications',
    userInfoMapping: { id: 'id', username: 'username', email: 'email', avatar: 'avatar' }
  },
  // --- 国内 ---
  {
    key: 'wechat',
    name: '微信',
    icon: 'M8.5 11a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm5 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM12 2C6.48 2 2 6.48 2 11.5c0 2.87 1.4 5.43 3.6 7.12L4.5 22l4.15-2.6c1.05.29 2.17.44 3.35.44 5.52 0 10-4.48 10-9.5S17.52 2 12 2z',
    color: '#07c160',
    category: 'domestic',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://open.weixin.qq.com/connect/qrconnect',
    defaultTokenUrl: 'https://api.weixin.qq.com/sns/oauth2/access_token',
    defaultUserinfoUrl: 'https://api.weixin.qq.com/sns/userinfo',
    defaultScopes: 'snsapi_login',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://open.weixin.qq.com/',
    clientIdParam: 'appid',
    userInfoMapping: { id: 'openid', username: 'nickname', avatar: 'headimgurl' }
  },
  {
    key: 'qq',
    name: 'QQ',
    icon: 'M12 2C8.5 2 6 4.5 6 7.5c0 1.5.5 3 1.5 4-.5 1-1.5 2.5-1.5 3.5 0 1 .5 1.5 1 1.5.5 0 1-.5 1.5-1 .5.5 1.5 1 2.5 1 1.5 0 3-.5 4-1.5.5.5 1 1 1.5 1 .5 0 1-.5 1-1.5 0-1-1-2.5-1.5-3.5 1-1 1.5-2.5 1.5-4C18 4.5 15.5 2 12 2z',
    color: '#12b7f5',
    category: 'domestic',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://graph.qq.com/oauth2.0/authorize',
    defaultTokenUrl: 'https://graph.qq.com/oauth2.0/token',
    defaultUserinfoUrl: 'https://graph.qq.com/user/get_user_info',
    defaultScopes: 'get_user_info',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://connect.qq.com/',
    userInfoMapping: { id: 'openid', username: 'nickname', avatar: 'figureurl_qq_2' }
  },
  {
    key: 'dingtalk',
    name: '钉钉',
    icon: 'M13.5 2L9 10h4l-2.5 8 6-9h-4l1-6h-4.5z',
    color: '#0089ff',
    category: 'domestic',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://login.dingtalk.com/oauth2/auth',
    defaultTokenUrl: 'https://api.dingtalk.com/v1.0/oauth2/userAccessToken',
    defaultUserinfoUrl: 'https://api.dingtalk.com/v1.0/contact/users/me',
    defaultScopes: 'openid',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://open.dingtalk.com/',
    userInfoMapping: { id: 'openId', username: 'nick', email: 'email', avatar: 'avatarUrl' }
  },
  {
    key: 'feishu',
    name: '飞书',
    icon: 'M12 2l-6 8h4l-2 8 10-10h-4l2-6h-4z',
    color: '#3370ff',
    category: 'domestic',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://open.feishu.cn/open-apis/authen/v1/authorize',
    defaultTokenUrl: 'https://open.feishu.cn/open-apis/authen/v1/oidc/access_token',
    defaultUserinfoUrl: 'https://open.feishu.cn/open-apis/authen/v1/user_info',
    defaultScopes: 'contact:user.base:readonly',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://open.feishu.cn/',
    clientIdParam: 'app_id',
    userInfoMapping: { id: 'data.open_id', username: 'data.name', email: 'data.email', avatar: 'data.avatar_url' }
  },
  {
    key: 'weibo',
    name: '微博',
    icon: 'M10.098 20.323c-3.977.391-7.414-1.406-7.672-4.02-.259-2.609 2.759-5.047 6.74-5.441 3.979-.394 7.413 1.404 7.671 4.018.259 2.6-2.759 5.049-6.739 5.439v.004zM9.05 17.219c-.384.616-1.208.884-1.829.602-.612-.279-.793-.991-.406-1.593.379-.595 1.176-.861 1.793-.601.623.263.82.992.442 1.592zm1.27-1.627c-.141.237-.449.353-.689.253-.236-.09-.313-.361-.177-.586.138-.227.436-.346.672-.255.239.09.315.36.18.586l.014.002zm.176-2.719c-1.893-.493-4.033.45-4.857 2.118-.836 1.704-.026 3.591 1.886 4.21 1.983.641 4.318-.361 5.132-2.179.8-1.793-.201-3.642-2.161-4.149zm7.563-1.224c-.346-.105-.57-.18-.405-.615.375-.977.42-1.804.014-2.404-.766-1.139-2.835-1.086-5.225-.03 0-.003-.734.323-.555-.27.357-1.151.276-2.107-.27-2.49-1.265-.886-4.633.034-7.515 2.054C1.566 8.535 0 10.818 0 12.813c0 3.807 4.883 6.121 9.66 6.121 6.255 0 10.42-3.635 10.42-6.526 0-1.745-1.469-2.736-2.022-2.919v-.724l-.001-.004zm3.299-5.111c-1.395-1.547-3.453-2.137-5.36-1.746h-.018c-.439.075-.715.495-.641.93.075.435.489.711.916.641 1.354-.27 2.805.149 3.803 1.249 1 1.104 1.295 2.594.9 3.93-.105.42.135.859.555.969.42.105.859-.135.975-.555v-.014c.54-1.883.135-3.979-1.245-5.514l.015.01zm-2.095 1.815c-.676-.751-1.66-1.05-2.603-.855-.375.075-.615.435-.539.811.075.375.435.615.81.541.465-.105.975.049 1.32.435.345.391.435.916.27 1.364-.135.361.046.766.405.896.361.135.765-.045.896-.405.331-.93.15-1.995-.466-2.685l.007-.002z',
    color: '#e6162d',
    category: 'domestic',
    supportsWeb: true,
    supportsMobile: true,
    defaultAuthUrl: 'https://api.weibo.com/oauth2/authorize',
    defaultTokenUrl: 'https://api.weibo.com/oauth2/access_token',
    defaultUserinfoUrl: 'https://api.weibo.com/2/users/show.json',
    defaultScopes: '',
    defaultResponseType: 'code',
    defaultGrantType: 'authorization_code',
    defaultTokenAuthMethod: 'client_secret_post',
    docsUrl: 'https://open.weibo.com/',
    userInfoMapping: { id: 'id', username: 'screen_name', avatar: 'profile_image_url' }
  }
]

// ============================================================
// 查询工具
// ============================================================

export const getTemplate = (key: string): ProviderTemplate | undefined =>
  PROVIDER_TEMPLATES.find(t => t.key === key)

export const getAllTemplates = (): ProviderTemplate[] => [...PROVIDER_TEMPLATES]

export const getTemplatesByCategory = (category: ProviderCategory): ProviderTemplate[] =>
  PROVIDER_TEMPLATES.filter(t => t.category === category)

/** 根据点分路径从对象中取值，如 getNestedValue({user:{uid:1}}, 'user.uid') => 1 */
export const getNestedValue = (obj: any, path: string): any => {
  if (!path) return undefined
  return path.split('.').reduce((acc, key) => acc?.[key], obj)
}
