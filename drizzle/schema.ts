import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

// 用户表
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  email: text('email'),
  nickname: text('nickname'),
  avatarUrl: text('avatar_url'),
  provider: text('provider').default('local'), // local / github / google / apple / cloudflare / vercel
  providerId: text('provider_id'), // 第三方平台的用户 ID
  providerData: text('provider_data'), // 第三方平台返回的原始数据 JSON
  status: integer('status').default(1), // 1:启用, 0:禁用
  role: text('role').default('user'), // user / admin
  createdAt: integer('created_at').default(Date.now()),
  updatedAt: integer('updated_at').default(Date.now())
})

// 第三方应用表
export const oauthClients = sqliteTable('oauth_clients', {
  id: text('id').primaryKey(),
  clientId: text('client_id').notNull().unique(),
  clientSecret: text('client_secret').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  redirectUri: text('redirect_uri').notNull(),
  homepage: text('homepage'),
  scope: text('scope').default('basic'),
  enabled: integer('enabled').default(1),
  createdAt: integer('created_at').default(Date.now()),
  updatedAt: integer('updated_at').default(Date.now())
})

// 授权码表
export const oauthCodes = sqliteTable('oauth_codes', {
  code: text('code').primaryKey(),
  clientId: text('client_id').notNull(),
  userId: text('user_id').notNull(),
  redirectUri: text('redirect_uri').notNull(),
  scope: text('scope'),
  expiresAt: integer('expires_at').notNull(), // 5分钟后过期
  used: integer('used').default(0), // 0:未使用, 1:已使用
  createdAt: integer('created_at').default(Date.now())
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
  createdAt: integer('created_at').default(Date.now()),
  updatedAt: integer('updated_at').default(Date.now())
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
  createdAt: integer('created_at').default(Date.now())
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