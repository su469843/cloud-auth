-- oauthClients 表新增字段：Authing 风格应用管理
ALTER TABLE `oauth_clients` ADD COLUMN `logo_url` text;
ALTER TABLE `oauth_clients` ADD COLUMN `visibility` text DEFAULT 'all';
ALTER TABLE `oauth_clients` ADD COLUMN `login_url` text;
ALTER TABLE `oauth_clients` ADD COLUMN `logout_callback_url` text;
ALTER TABLE `oauth_clients` ADD COLUMN `auth_method_config` text;