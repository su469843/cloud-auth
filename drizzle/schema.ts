import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

// 用户表
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  email: text('email'),
  phone: text('phone'), // 手机号
  phoneVerified: integer('phone_verified').default(0), // 0:未验证, 1:已验证
  nickname: text('nickname'),
  avatarUrl: text('avatar_url'),
  provider: text('provider').default('local'), // local / github / google / apple / cloudflare / vercel
  providerId: text('provider_id'), // 第三方平台的用户 ID
  providerData: text('provider_data'), // 第三方平台返回的原始数据 JSON
  status: integer('status').default(1), // 1:启用, 0:禁用
  role: text('role').default('user'), // user / admin
  emailVerified: integer('email_verified').default(0), // 0:未验证, 1:已验证
  createdAt: integer('created_at').$defaultFn(() => Date.now()),
  updatedAt: integer('updated_at').$defaultFn(() => Date.now())
})

// 第三方应用表
export const oauthClients = sqliteTable('oauth_clients', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull().unique(),
  clientSecret: text('client_secret').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  redirectUri: text('redirect_uri').notNull(),
  redirectUris: text('redirect_uris'), // 多回调地址 JSON 数组（兼容现有 redirectUri）
  appType: text('app_type').default('web'), // web / spa / mobile
  homepage: text('homepage'),
  scope: text('scope').default('basic'),
  enabled: integer('enabled').default(1),
  // 子项目验证方式独立配置（每个 client 可独立开关）
  // 1:启用, 0:禁用；默认值确保向后兼容（已有 client 默认开启密码+邮件登录）
  enablePassword: integer('enable_password').default(1), // 账号密码登录
  enableEmail: integer('enable_email').default(1), // 邮件验证（注册/找回密码时）
  enablePhone: integer('enable_phone').default(0), // 手机号验证
  enableGithub: integer('enable_github').default(0), // GitHub OAuth
  enableGoogle: integer('enable_google').default(0), // Google OAuth
  enableApple: integer('enable_apple').default(0), // Apple OAuth
  enableCloudflare: integer('enable_cloudflare').default(0), // Cloudflare OAuth
  enableVercel: integer('enable_vercel').default(0), // Vercel OAuth
  logoUrl: text('logo_url'),                         // 应用 Logo URL
  visibility: text('visibility').default('all'),      // all / web / mobile
  loginUrl: text('login_url'),                        // 发起登录 URL
  logoutCallbackUrl: text('logout_callback_url'),     // 登出回调 URL
  authMethodConfig: text('auth_method_config'),       // JSON 认证方式配置
  createdAt: integer('created_at').$defaultFn(() => Date.now()),
  updatedAt: integer('updated_at').$defaultFn(() => Date.now())
})

// 授权码表
export const oauthCodes = sqliteTable('oauth_codes', {
  code: text('code').primaryKey(),
  clientId: text('client_id').notNull(),
  userId: text('user_id').notNull(),
  redirectUri: text('redirect_uri').notNull(),
  scope: text('scope'),
  codeChallenge: text('code_challenge'), // PKCE code challenge
  codeChallengeMethod: text('code_challenge_method'), // PKCE 方法，通常 'S256'
  expiresAt: integer('expires_at').notNull(), // 5分钟后过期
  used: integer('used').default(0), // 0:未使用, 1:已使用
  createdAt: integer('created_at').$defaultFn(() => Date.now())
})

// Token表
export const oauthTokens = sqliteTable('oauth_tokens', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull(),
  userId: text('user_id').notNull(),
  accessToken: text('access_token').notNull().unique(),
  refreshToken: text('refresh_token').notNull().unique(),
  scope: text('scope'),
  expiresAt: integer('expires_at').notNull(), // 2小时过期
  revoked: integer('revoked').default(0), // 0:有效, 1:已撤销
  createdAt: integer('created_at').$defaultFn(() => Date.now()),
  updatedAt: integer('updated_at').$defaultFn(() => Date.now())
})

// 登录日志表
export const loginLogs = sqliteTable('login_logs', {
  id: text('id').primaryKey(),
  userId: text('user_id'),
  clientId: text('client_id'),
  ip: text('ip'),
  userAgent: text('user_agent'),
  loginType: text('login_type'), // password / refresh / oauth
  success: integer('success').default(1), // 1:成功, 0:失败
  createdAt: integer('created_at').$defaultFn(() => Date.now())
})

// 品牌配置表
export const brands = sqliteTable('brands', {
  id: text('id').primaryKey(),
  appName: text('app_name').notNull().default('统一认证中心'),
  logoUrl: text('logo_url'),
  primaryColor: text('primary_color').default('#4f46e5'),
  customCss: text('custom_css'),
  loginPageConfig: text('login_page_config'), // JSON: 布局配置
  updatedAt: integer('updated_at').$defaultFn(() => Date.now())
})

// 邮件模板表
export const emailTemplates = sqliteTable('email_templates', {
  id: text('id').primaryKey(),
  name: text('name').notNull(), // verify-email / reset-password / register-notice
  subject: text('subject').notNull(),
  htmlContent: text('html_content').notNull(),
  updatedAt: integer('updated_at').$defaultFn(() => Date.now())
})

// 邮件发送日志表
export const emailLogs = sqliteTable('email_logs', {
  id: text('id').primaryKey(),
  to: text('to').notNull(),
  subject: text('subject').notNull(),
  templateName: text('template_name'),
  status: text('status').default('pending'), // pending / sent / failed
  error: text('error'),
  createdAt: integer('created_at').$defaultFn(() => Date.now())
})

// Webhook 配置表
export const webhooks = sqliteTable('webhooks', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  url: text('url').notNull(),
  secret: text('secret'), // 可选，用于 HMAC-SHA256 签名
  events: text('events').notNull(), // JSON 数组: ['user.register', 'user.login']
  enabled: integer('enabled').default(1), // 1:启用, 0:禁用
  createdAt: integer('created_at').$defaultFn(() => Date.now()),
  updatedAt: integer('updated_at').$defaultFn(() => Date.now())
})

// 事件记录表
export const events = sqliteTable('events', {
  id: text('id').primaryKey(),
  eventName: text('event_name').notNull(),
  userId: text('user_id'),
  payload: text('payload'), // JSON
  createdAt: integer('created_at').$defaultFn(() => Date.now())
})

// Webhook 发送日志表
export const webhookLogs = sqliteTable('webhook_logs', {
  id: text('id').primaryKey(),
  webhookId: text('webhook_id').notNull(),
  eventId: text('event_id').notNull(),
  status: text('status').default('sent'), // sent / failed
  responseCode: integer('response_code'),
  error: text('error'),
  createdAt: integer('created_at').$defaultFn(() => Date.now())
})

// 社交登录提供商配置表（v2：支持 Web/Mobile 双配置 + OAuth 标准参数 + secret 加密存储）
// 每个 provider 一行，webConfig/mobileConfig 存储加密后的 JSON
// JSON 结构：{ clientId, clientSecret(加密), redirectUri, responseType, grantType, tokenAuthMethod, scopes, authUrl?, tokenUrl?, userinfoUrl? }
export const oauthProviderConfigs = sqliteTable('oauth_provider_configs', {
  id: text('id').primaryKey(), // providerKey: 'github', 'google', 'wechat' 等
  providerKey: text('provider_key').notNull().unique(), // 与模板 key 对应
  providerName: text('provider_name').notNull(), // 显示名称（冗余，方便查询）
  enabled: integer('enabled').default(0), // 0:禁用, 1:启用（全局开关）
  // Web 端配置（AES-GCM 加密的 JSON，包含 clientSecret 等敏感信息）
  webConfig: text('web_config'), // null 表示未配置 Web 端
  // Mobile 端配置（AES-GCM 加密的 JSON）
  mobileConfig: text('mobile_config'), // null 表示未配置 Mobile 端
  createdAt: integer('created_at').$defaultFn(() => Date.now()),
  updatedAt: integer('updated_at').$defaultFn(() => Date.now())
})

// 安全策略表（单行配置表）
export const securityPolicies = sqliteTable('security_policies', {
  id: text('id').primaryKey().default('default'),
  // 密码策略
  minPasswordLength: integer('min_password_length').default(8),
  requireUppercase: integer('require_uppercase').default(0),
  requireLowercase: integer('require_lowercase').default(0),
  requireNumbers: integer('require_numbers').default(0),
  requireSpecialChars: integer('require_special_chars').default(0),
  // 登录策略
  maxLoginAttempts: integer('max_login_attempts').default(5),
  lockoutDuration: integer('lockout_duration').default(900), // 秒，默认15分钟
  // IP 策略
  ipMode: text('ip_mode').default('disabled'), // disabled / blacklist / whitelist
  ipList: text('ip_list'), // JSON 数组
  // 会话策略
  sessionTimeout: integer('session_timeout').default(7200), // 秒，默认2小时
  updatedAt: integer('updated_at').$defaultFn(() => Date.now())
})

// 服务商凭据表（加密存储邮件/短信 API 密钥）
// 密钥使用 AES-GCM 加密，加密密钥从 ENCRYPTION_KEY 环境变量派生
// 使用时解密 → 调用 API → 解密后的明文仅存在于函数作用域内，随 GC 回收
export const providerCredentials = sqliteTable('provider_credentials', {
  id: text('id').primaryKey(), // providerKey: 'resend', 'sms_aliyun', 'sms_tencent' 等
  providerName: text('provider_name').notNull(), // 显示名称
  providerType: text('provider_type').notNull(), // email / sms
  encryptedCredential: text('encrypted_credential').notNull(), // AES-GCM 加密的 JSON
  enabled: integer('enabled').default(1),
  createdAt: integer('created_at').$defaultFn(() => Date.now()),
  updatedAt: integer('updated_at').$defaultFn(() => Date.now())
})

// 类型导出
export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert
export type OAuthClient = typeof oauthClients.$inferSelect
export type NewOAuthClient = typeof oauthClients.$inferInsert
export type OAuthCode = typeof oauthCodes.$inferSelect
export type NewOAuthCode = typeof oauthCodes.$inferInsert
export type OAuthToken = typeof oauthTokens.$inferSelect
export type NewOAuthToken = typeof oauthTokens.$inferInsert
export type LoginLog = typeof loginLogs.$inferSelect
export type NewLoginLog = typeof loginLogs.$inferInsert
export type Brand = typeof brands.$inferSelect
export type NewBrand = typeof brands.$inferInsert
export type EmailTemplate = typeof emailTemplates.$inferSelect
export type NewEmailTemplate = typeof emailTemplates.$inferInsert
export type EmailLog = typeof emailLogs.$inferSelect
export type NewEmailLog = typeof emailLogs.$inferInsert
export type Webhook = typeof webhooks.$inferSelect
export type NewWebhook = typeof webhooks.$inferInsert
export type Event = typeof events.$inferSelect
export type NewEvent = typeof events.$inferInsert
export type WebhookLog = typeof webhookLogs.$inferSelect
export type NewWebhookLog = typeof webhookLogs.$inferInsert
export type OAuthProviderConfig = typeof oauthProviderConfigs.$inferSelect
export type NewOAuthProviderConfig = typeof oauthProviderConfigs.$inferInsert
export type SecurityPolicy = typeof securityPolicies.$inferSelect
export type NewSecurityPolicy = typeof securityPolicies.$inferInsert
export type ProviderCredential = typeof providerCredentials.$inferSelect
export type NewProviderCredential = typeof providerCredentials.$inferInsert