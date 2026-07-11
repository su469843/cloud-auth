-- 增量迁移：为现有表添加字段 + 新建 4 张表
-- 注意：远程 D1 已存在 users / oauth_clients / oauth_codes / oauth_tokens / login_logs

-- 1. users 表增加 email_verified 字段
ALTER TABLE `users` ADD COLUMN `email_verified` integer DEFAULT 0;

-- 2. oauth_clients 表增加 redirect_uris 与 app_type 字段
ALTER TABLE `oauth_clients` ADD COLUMN `redirect_uris` text;
ALTER TABLE `oauth_clients` ADD COLUMN `app_type` text DEFAULT 'web';

-- 3. 新建 brands 品牌配置表
CREATE TABLE `brands` (
	`id` text PRIMARY KEY NOT NULL,
	`app_name` text DEFAULT '统一认证中心' NOT NULL,
	`logo_url` text,
	`primary_color` text DEFAULT '#4f46e5',
	`custom_css` text,
	`login_page_config` text,
	`updated_at` integer
);

-- 4. 新建 email_templates 邮件模板表
CREATE TABLE `email_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`subject` text NOT NULL,
	`html_content` text NOT NULL,
	`updated_at` integer
);

-- 5. 新建 email_logs 邮件发送日志表
CREATE TABLE `email_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`to` text NOT NULL,
	`subject` text NOT NULL,
	`template_name` text,
	`status` text DEFAULT 'pending',
	`error` text,
	`created_at` integer
);

-- 6. 新建 security_policies 安全策略表
CREATE TABLE `security_policies` (
	`id` text PRIMARY KEY DEFAULT 'default' NOT NULL,
	`min_password_length` integer DEFAULT 8,
	`require_uppercase` integer DEFAULT 0,
	`require_lowercase` integer DEFAULT 0,
	`require_numbers` integer DEFAULT 0,
	`require_special_chars` integer DEFAULT 0,
	`max_login_attempts` integer DEFAULT 5,
	`lockout_duration` integer DEFAULT 900,
	`ip_mode` text DEFAULT 'disabled',
	`ip_list` text,
	`session_timeout` integer DEFAULT 7200,
	`updated_at` integer
);
