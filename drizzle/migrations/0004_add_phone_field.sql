-- 0004_add_phone_field.sql
-- 为 users 表添加手机号字段，支持手机号验证码登录

ALTER TABLE users ADD COLUMN phone TEXT;
ALTER TABLE users ADD COLUMN phone_verified INTEGER DEFAULT 0;

-- 为 phone 字段创建唯一索引，支持手机号登录查询
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users(phone) WHERE phone IS NOT NULL;
