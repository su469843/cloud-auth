-- 0003: 子项目验证方式配置 + 服务商凭据加密存储

-- 1. 为 oauth_clients 表添加验证方式配置字段
ALTER TABLE oauth_clients ADD COLUMN enable_password INTEGER DEFAULT 1;
ALTER TABLE oauth_clients ADD COLUMN enable_email INTEGER DEFAULT 1;
ALTER TABLE oauth_clients ADD COLUMN enable_phone INTEGER DEFAULT 0;
ALTER TABLE oauth_clients ADD COLUMN enable_github INTEGER DEFAULT 0;
ALTER TABLE oauth_clients ADD COLUMN enable_google INTEGER DEFAULT 0;
ALTER TABLE oauth_clients ADD COLUMN enable_apple INTEGER DEFAULT 0;
ALTER TABLE oauth_clients ADD COLUMN enable_cloudflare INTEGER DEFAULT 0;
ALTER TABLE oauth_clients ADD COLUMN enable_vercel INTEGER DEFAULT 0;

-- 2. 创建服务商凭据表（加密存储邮件/短信 API 密钥）
CREATE TABLE IF NOT EXISTS provider_credentials (
  id TEXT PRIMARY KEY,
  provider_name TEXT NOT NULL,
  provider_type TEXT NOT NULL, -- email / sms
  encrypted_credential TEXT NOT NULL, -- AES-GCM 加密的 JSON
  enabled INTEGER DEFAULT 1,
  created_at INTEGER DEFAULT (strftime('%s', 'now') * 1000),
  updated_at INTEGER DEFAULT (strftime('%s', 'now') * 1000)
);
