# Tasks

## 第一阶段（P0）

- [x] Task 1: 扩展数据库 Schema，新增安全策略、邮件服务相关表结构
  - [x] SubTask 1.1: 在 `drizzle/schema.ts` 新增 brands、email_templates、email_logs、security_policies 表
  - [x] SubTask 1.2: 在 users 表增加 `emailVerified` 字段，在 oauthClients 表增加 `appType` 字段
  - [x] SubTask 1.3: 生成迁移 SQL 并通过 wrangler 在远程 D1 执行迁移
  - [x] SubTask 1.4: 插入默认安全策略记录和默认邮件模板

- [x] Task 2: 实现邮件服务集成模块
  - [x] SubTask 2.1: 创建 `server/utils/email.ts`，封装 Resend API 调用（发送邮件、模板渲染）
  - [x] SubTask 2.2: 创建 `server/api/admin/email-config.get.ts` 和 `email-config.put.ts`，管理员配置 Resend API Key 和发件人
  - [x] SubTask 2.3: 创建 `server/api/admin/email-test.post.ts`，发送测试邮件
  - [x] SubTask 2.4: 创建 `pages/admin/email.vue` 邮件配置管理页面
  - [x] SubTask 2.5: 在 `nuxt.config.ts` 添加 Resend 相关运行时配置

- [x] Task 3: 实现邮箱验证流程
  - [x] SubTask 3.1: 创建 `server/api/auth/send-verification.post.ts`，生成验证码存入 KV 并发送邮件
  - [x] SubTask 3.2: 创建 `server/api/auth/verify-email.post.ts`，校验验证码并更新 emailVerified 字段
  - [x] SubTask 3.3: 修改 `server/api/auth/register.post.ts`，注册成功后自动发送验证邮件
  - [x] SubTask 3.4: 修改 `server/api/auth/login.post.ts`，未验证邮箱用户登录时返回提示
  - [x] SubTask 3.5: 创建 `pages/verify-email.vue` 邮箱验证提示页面

- [x] Task 4: 实现密码重置流程
  - [x] SubTask 4.1: 创建 `server/api/auth/forgot-password.post.ts`，生成重置码存入 KV 并发送重置邮件
  - [x] SubTask 4.2: 创建 `server/api/auth/reset-password.post.ts`，校验重置码并更新密码
  - [x] SubTask 4.3: 创建 `pages/forgot-password.vue` 忘记密码页面
  - [x] SubTask 4.4: 创建 `pages/reset-password.vue` 密码重置页面

- [x] Task 5: 实现安全策略中心
  - [x] SubTask 5.1: 创建 `server/utils/security.ts`，封装密码强度校验、登录失败锁定、IP 策略检查
  - [x] SubTask 5.2: 创建 `server/api/admin/security.get.ts` 和 `security.put.ts`，读取和更新安全策略
  - [x] SubTask 5.3: 修改 `server/api/auth/login.post.ts`，集成登录失败锁定逻辑
  - [x] SubTask 5.4: 修改 `server/api/auth/register.post.ts`，集成密码强度校验
  - [x] SubTask 5.5: 创建 `server/middleware/01.ip-policy.ts`，IP 黑白名单中间件
  - [x] SubTask 5.6: 创建 `pages/admin/security.vue` 安全策略管理页面

- [x] Task 6: 实现会话管理
  - [x] SubTask 6.1: 在 KV 中存储会话信息（userId、登录时间、IP、UserAgent），登录时写入
  - [x] SubTask 6.2: 创建 `server/api/admin/sessions.get.ts`，查询在线会话列表
  - [x] SubTask 6.3: 创建 `server/api/admin/sessions.delete.ts`，强制下线指定会话
  - [x] SubTask 6.4: 在管理后台仪表盘页面增加会话管理入口

- [x] Task 7: 第一阶段集成与部署验证
  - [x] SubTask 7.1: 全量构建并部署到 Cloudflare Pages（构建成功，exit 0）
  - [ ] SubTask 7.2: 验证注册 → 邮箱验证 → 登录全流程（需部署后手动验证）
  - [ ] SubTask 7.3: 验证忘记密码 → 邮件重置 → 登录全流程（需部署后手动验证）
  - [ ] SubTask 7.4: 验证安全策略（密码强度、登录锁定、IP策略）生效（需部署后手动验证）
  - [ ] SubTask 7.5: 验证管理员邮件配置和测试邮件发送（需部署后手动验证）

## 第二阶段（P1）

- [x] Task 8: 实现品牌化系统
  - [x] SubTask 8.1: 在 `drizzle/schema.ts` 确认 brands 表结构（Logo URL、主题色、自定义 CSS、应用名称）
  - [x] SubTask 8.2: 创建 `server/api/admin/brand.get.ts` 和 `brand.put.ts`，读取和更新品牌配置
  - [x] SubTask 8.3: 创建 `server/utils/brand.ts`，提供 `getBrandConfig()` 读取品牌配置
  - [x] SubTask 8.4: 创建 `pages/admin/brand.vue` 品牌化设置页面
  - [x] SubTask 8.5: 修改 `layouts/default.vue` 和 `pages/login.vue` 等用户可见页面，应用品牌化样式
  - [x] SubTask 8.6: 修改 `pages/oauth/authorize.vue` 授权页，显示品牌化 Logo 和应用名称

- [x] Task 9: 实现事件监听系统
  - [x] SubTask 9.1: 在 `drizzle/schema.ts` 新增 events、webhooks、webhook_logs 表
  - [x] SubTask 9.2: 创建 `server/utils/events.ts`，封装事件触发和 Webhook 发送逻辑（含重试）
  - [x] SubTask 9.3: 创建 `server/api/admin/webhooks.get.ts`、`webhooks.post.ts`、`webhooks.put.ts`、`webhooks.delete.ts`
  - [x] SubTask 9.4: 在注册、登录、密码修改等 API 中集成事件触发
  - [x] SubTask 9.5: 创建 `pages/admin/events.vue` 事件和 Webhook 管理页面

- [x] Task 10: 扩展多应用类型支持
  - [x] SubTask 10.1: oauthClients 表已有 appType/redirectUris；oauthCodes 新增 codeChallenge/codeChallengeMethod
  - [x] SubTask 10.2: 修改 clients.post.ts 和 clients.patch.ts，支持创建不同类型应用
  - [x] SubTask 10.3: 修改 authorize.get.ts，支持 PKCE 参数（code_challenge、code_challenge_method）
  - [x] SubTask 10.4: 修改 token.post.ts，支持 PKCE 验证（code_verifier）和无 Secret 模式
  - [x] SubTask 10.5: 修改 clients.vue，创建应用时选择类型，SPA/移动端不显示 Secret
  - [x] SubTask 10.6: oauthCodes 表新增 codeChallenge 和 codeChallengeMethod 字段

- [x] Task 11: 社会化登录插件化改造
  - [x] SubTask 11.1: 在 `drizzle/schema.ts` 新增 oauth_provider_configs 表（provider、enabled、clientId、clientSecret、config JSON）
  - [x] SubTask 11.2: 重构 `server/utils/oauth-providers.ts`，从数据库读取 Provider 配置，设计 Provider 注册接口
  - [x] SubTask 11.3: 新增微信、QQ、钉钉、飞书 Provider 实现
  - [x] SubTask 11.4: 创建 `server/api/admin/oauth-providers.get.ts` 和 `oauth-providers.put.ts`，管理 Provider 配置
  - [x] SubTask 11.5: 创建 `pages/admin/oauth-providers.vue` 社会化登录配置页面
  - [x] SubTask 11.6: 修改 `pages/login.vue`，根据启用的 Provider 动态显示登录按钮

- [x] Task 12: 第二阶段集成与部署验证
  - [x] SubTask 12.1: 全量构建并部署（构建成功，exit 0，产物 1.04 MB / 359 kB gzip）
  - [ ] SubTask 12.2: 验证品牌化配置在所有用户可见页面生效（需部署后手动验证）
  - [ ] SubTask 12.3: 验证 Webhook 事件触发和重试机制（需部署后手动验证）
  - [ ] SubTask 12.4: 验证三种应用类型的 OAuth 流程（标准授权码、PKCE-SPA、PKCE-移动端）（需部署后手动验证）
  - [ ] SubTask 12.5: 验证社会化登录配置和登录流程（需部署后手动验证）

## 第三阶段（P2 - 后续规划，不在当前实施范围）
- MFA 多因素认证（TOTP）
- 用户自定义字段
- 审计日志增强

# Task Dependencies
- [Task 3] depends on [Task 1, Task 2]
- [Task 4] depends on [Task 1, Task 2]
- [Task 5] depends on [Task 1]
- [Task 6] depends on [Task 5]
- [Task 7] depends on [Task 3, Task 4, Task 5, Task 6]
- [Task 9] depends on [Task 1]
- [Task 10] depends on [Task 1]
- [Task 11] depends on [Task 1]
- [Task 12] depends on [Task 8, Task 9, Task 10, Task 11]
