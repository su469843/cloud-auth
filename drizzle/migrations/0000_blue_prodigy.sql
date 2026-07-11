CREATE TABLE `brands` (
	`id` text PRIMARY KEY NOT NULL,
	`app_name` text DEFAULT '统一认证中心' NOT NULL,
	`logo_url` text,
	`primary_color` text DEFAULT '#4f46e5',
	`custom_css` text,
	`login_page_config` text,
	`updated_at` integer
);
--> statement-breakpoint
CREATE TABLE `email_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`to` text NOT NULL,
	`subject` text NOT NULL,
	`template_name` text,
	`status` text DEFAULT 'pending',
	`error` text,
	`created_at` integer
);
--> statement-breakpoint
CREATE TABLE `email_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`subject` text NOT NULL,
	`html_content` text NOT NULL,
	`updated_at` integer
);
--> statement-breakpoint
CREATE TABLE `login_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`client_id` text,
	`ip` text,
	`user_agent` text,
	`login_type` text,
	`success` integer DEFAULT 1,
	`created_at` integer
);
--> statement-breakpoint
CREATE TABLE `oauth_clients` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`client_secret` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`redirect_uri` text NOT NULL,
	`redirect_uris` text,
	`app_type` text DEFAULT 'web',
	`homepage` text,
	`scope` text DEFAULT 'basic',
	`enabled` integer DEFAULT 1,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_clients_client_id_unique` ON `oauth_clients` (`client_id`);--> statement-breakpoint
CREATE TABLE `oauth_codes` (
	`code` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`user_id` text NOT NULL,
	`redirect_uri` text NOT NULL,
	`scope` text,
	`expires_at` integer NOT NULL,
	`used` integer DEFAULT 0,
	`created_at` integer
);
--> statement-breakpoint
CREATE TABLE `oauth_tokens` (
	`id` text PRIMARY KEY NOT NULL,
	`client_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text NOT NULL,
	`refresh_token` text NOT NULL,
	`scope` text,
	`expires_at` integer NOT NULL,
	`revoked` integer DEFAULT 0,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_tokens_access_token_unique` ON `oauth_tokens` (`access_token`);--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_tokens_refresh_token_unique` ON `oauth_tokens` (`refresh_token`);--> statement-breakpoint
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
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password_hash` text NOT NULL,
	`email` text,
	`nickname` text,
	`avatar_url` text,
	`provider` text DEFAULT 'local',
	`provider_id` text,
	`provider_data` text,
	`status` integer DEFAULT 1,
	`role` text DEFAULT 'user',
	`email_verified` integer DEFAULT 0,
	`created_at` integer,
	`updated_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);