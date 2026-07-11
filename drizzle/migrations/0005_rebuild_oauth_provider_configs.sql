-- 0005: 重建 oauth_provider_configs 表，支持 Web/Mobile 双配置 + OAuth 标准参数 + secret 加密存储
-- 旧表数据无法自动迁移（结构变化太大），如需保留旧配置请手动导出后重新填写

-- 备份旧表（如果存在数据）
CREATE TABLE IF NOT EXISTS oauth_provider_configs_backup AS SELECT * FROM oauth_provider_configs;

-- 删除旧表
DROP TABLE IF EXISTS oauth_provider_configs;

-- 创建新表
CREATE TABLE oauth_provider_configs (
  id TEXT PRIMARY KEY,
  provider_key TEXT NOT NULL UNIQUE,
  provider_name TEXT NOT NULL,
  enabled INTEGER DEFAULT 0,
  web_config TEXT,      -- AES-GCM 加密的 JSON
  mobile_config TEXT,   -- AES-GCM 加密的 JSON
  created_at INTEGER,
  updated_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_oauth_provider_configs_key ON oauth_provider_configs(provider_key);
CREATE INDEX IF NOT EXISTS idx_oauth_provider_configs_enabled ON oauth_provider_configs(enabled);
