-- P1 阶段增量迁移：新增 webhooks / events / webhook_logs / oauth_provider_configs / provider_credentials 表
-- 以及 oauth_codes 表新增 PKCE 字段

-- 1. oauth_codes 表新增 PKCE 字段
ALTER TABLE `oauth_codes` ADD COLUMN `code_challenge` text;
ALTER TABLE `oauth_codes` ADD COLUMN `code_challenge_method` text;

-- 2. 新建 webhooks 表
CREATE TABLE `webhooks` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`url` text NOT NULL,
	`secret` text,
	`events` text NOT NULL,
	`enabled` integer DEFAULT 1,
	`created_at` integer,
	`updated_at` integer
);

-- 3. 新建 events 表
CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`event_name` text NOT NULL,
	`user_id` text,
	`payload` text,
	`created_at` integer
);

-- 4. 新建 webhook_logs 表
CREATE TABLE `webhook_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`webhook_id` text NOT NULL,
	`event_id` text NOT NULL,
	`status` text DEFAULT 'sent',
	`response_code` integer,
	`error` text,
	`created_at` integer
);

-- 5. 新建 oauth_provider_configs 表
CREATE TABLE `oauth_provider_configs` (
	`id` text PRIMARY KEY NOT NULL,
	`provider_name` text NOT NULL,
	`client_id` text NOT NULL,
	`client_secret` text NOT NULL,
	`enabled` integer DEFAULT 0,
	`config` text,
	`created_at` integer,
	`updated_at` integer
);

-- 6. 新建 provider_credentials 表
CREATE TABLE `provider_credentials` (
	`id` text PRIMARY KEY NOT NULL,
	`provider_name` text NOT NULL,
	`provider_type` text NOT NULL,
	`encrypted_credential` text NOT NULL,
	`enabled` integer DEFAULT 1,
	`created_at` integer,
	`updated_at` integer
);