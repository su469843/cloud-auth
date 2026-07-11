# 身份认证平台改造 Spec

## Why

现有 cloud-auth 项目功能基础但体验不佳，需对标 Authing 进行改造，打造自部署的身份认证平台。支持社会化登录扩展、品牌化定制、邮件服务集成、安全策略中心、多应用类型管理和事件监听，使平台可作为统一认证中心对接多个业务系统。

## What Changes

### 第一阶段（P0 - 必须完成）
- **邮件服务集成**：集成 Resend 作为默认邮件服务，支持验证邮件、密码重置、注册通知等事务邮件，后台可配置邮件模板和 API Key
- **安全策略中心**：密码强度策略、登录失败锁定、IP 黑白名单、会话管理、登录历史审计
- **忘记密码/密码重置流程**：基于邮件验证码的密码重置
- **邮箱验证流程**：注册后邮箱验证，未验证邮箱限制登录

### 第二阶段（P1）
- **品牌化系统**：后台可视化配置 Logo、主题色、自定义 CSS、登录页布局，所有用户可见页面应用品牌化样式
- **事件监听系统**：用户注册、登录、密码修改等事件 Webhook，可配置回调地址，支持重试机制
- **应用类型扩展**：支持标准 Web 应用（授权码+Secret）、SPA 单页应用（PKCE 无 Secret）、移动端应用（PKCE + 自定义 URL Scheme）
- **社会化登录插件化**：保留现有 5 个 Provider，新增微信、QQ、钉钉、飞书，设计可扩展的 Provider 接口，后台可配置开关和密钥

### 第三阶段（P2）
- **MFA 多因素认证**：TOTP（Google Authenticator）支持，可选强制开启
- **用户自定义字段**：管理员可定义扩展字段，支持文本、数字、日期等类型
- **审计日志增强**：操作日志、API 调用日志、管理员操作记录

## Impact

- **Affected specs**: 无（首次规格文档）
- **Affected code**:
  - `drizzle/schema.ts` — 新增 security_policies、email_templates、email_logs、events、webhooks、brands 等表
  - `server/utils/` — 新增 email.ts、security.ts、events.ts 等工具模块
  - `server/api/` — 新增密码重置、邮箱验证、Webhook 管理等 API
  - `pages/admin/` — 新增安全策略、品牌化、邮件配置、事件管理等管理页面
  - `pages/` — 登录/注册页集成品牌化样式和邮箱验证流程
  - `nuxt.config.ts` — 新增 Resend、品牌化相关运行时配置
  - `wrangler.toml` — 新增环境变量和绑定

## ADDED Requirements

### Requirement: 邮件服务集成

系统 SHALL 集成 Resend 邮件服务，支持发送验证邮件、密码重置邮件、注册通知等事务邮件。管理员 SHALL 能在后台配置 Resend API Key 和邮件模板。

#### Scenario: 发送验证邮件
- **WHEN** 用户注册成功
- **THEN** 系统生成验证码并存入 KV（30分钟过期），通过 Resend 发送验证邮件到用户邮箱
- **AND** 返回注册成功提示"请检查邮箱完成验证"

#### Scenario: 配置邮件服务
- **WHEN** 管理员在后台邮件设置页面填写 Resend API Key 和发件人地址
- **THEN** 系统保存配置到 D1 数据库
- **AND** 提供"发送测试邮件"按钮验证配置是否正确

#### Scenario: 密码重置流程
- **WHEN** 用户在忘记密码页面提交邮箱
- **THEN** 系统生成重置码存入 KV（30分钟过期），发送密码重置邮件
- **AND** 用户点击邮件链接进入重置页面，输入新密码完成重置

### Requirement: 安全策略中心

系统 SHALL 提供统一的安全策略配置，包括密码策略、登录限制、IP 策略、会话管理。所有策略 SHALL 在后台可视化管理，修改后立即生效。

#### Scenario: 密码强度策略
- **WHEN** 管理员设置最小密码长度为 12，要求包含大小写字母、数字、特殊字符
- **THEN** 用户注册和修改密码时 SHALL 强制校验密码强度
- **AND** 不符合策略的密码返回具体错误提示

#### Scenario: 登录失败锁定
- **WHEN** 同一账户连续登录失败超过阈值（默认 5 次）
- **THEN** 系统锁定该账户 15 分钟，期间拒绝登录
- **AND** 记录锁定事件到登录日志

#### Scenario: IP 黑白名单
- **WHEN** 管理员配置 IP 黑名单
- **THEN** 黑名单 IP 的请求返回 403 拒绝访问
- **AND** 白名单模式下仅允许白名单 IP 访问

#### Scenario: 会话管理
- **WHEN** 管理员设置会话超时为 2 小时
- **THEN** 用户 access_token 2 小时后过期，需通过 refresh_token 刷新
- **AND** 管理员可查看在线会话列表，可强制下线指定会话

### Requirement: 品牌化系统

系统 SHALL 支持管理员自定义品牌外观，包括 Logo、主题色、自定义 CSS、应用名称。所有用户可见页面（登录、注册、密码重置、OAuth 授权页）SHALL 应用品牌化配置。

#### Scenario: 自定义品牌外观
- **WHEN** 管理员在品牌设置页面上传 Logo、设置主题色、编写自定义 CSS
- **THEN** 所有用户可见页面立即应用新的品牌样式
- **AND** OAuth 授权页显示管理员配置的应用名称和 Logo

### Requirement: 事件监听系统

系统 SHALL 在用户注册、登录、密码修改等关键行为发生时触发 Webhook 事件。管理员 SHALL 能配置 Webhook 回调 URL 和订阅的事件类型。

#### Scenario: 用户注册事件
- **WHEN** 新用户注册成功
- **THEN** 系统向所有订阅 `user.registered` 事件的 Webhook 发送 POST 请求
- **AND** 请求体包含用户信息和事件时间戳
- **AND** 失败时重试 3 次，间隔递增

#### Scenario: 用户登录事件
- **WHEN** 用户登录成功
- **THEN** 系统向所有订阅 `user.login` 事件的 Webhook 发送 POST 请求
- **AND** 请求体包含用户信息、登录 IP、设备信息

### Requirement: 多应用类型支持

系统 SHALL 支持创建三种类型的应用：标准 Web 应用、SPA 单页应用、移动端应用。不同类型使用不同的 OAuth 流程。

#### Scenario: 创建标准 Web 应用
- **WHEN** 管理员创建"标准 Web 应用"类型的应用
- **THEN** 系统生成 Client ID 和 Client Secret
- **AND** 该应用使用标准授权码模式，需要 Client Secret 换取 Token

#### Scenario: 创建 SPA 应用
- **WHEN** 管理员创建"SPA 单页应用"类型的应用
- **THEN** 系统生成 Client ID（无 Client Secret）
- **AND** 该应用使用 PKCE 模式，客户端生成 code_verifier/code_challenge

#### Scenario: 创建移动端应用
- **WHEN** 管理员创建"移动端应用"类型的应用
- **THEN** 系统生成 Client ID（无 Client Secret）
- **AND** 该应用使用 PKCE 模式 + 自定义 URL Scheme 回调

### Requirement: 社会化登录插件化

系统 SHALL 提供可扩展的社会化登录 Provider 接口，管理员可在后台配置各 Provider 的开关和密钥。SHALL 内置支持 GitHub、Google、Apple、Cloudflare、Vercel、微信、QQ、钉钉、飞书。

#### Scenario: 配置社会化登录
- **WHEN** 管理员在后台社会化登录页面启用 GitHub 并填写 Client ID 和 Client Secret
- **THEN** 登录页面显示 GitHub 登录按钮
- **AND** 用户点击后跳转到 GitHub 授权页面

#### Scenario: 扩展自定义 Provider
- **WHEN** 开发者需要添加新的 OAuth Provider
- **THEN** 实现 Provider 接口（authUrl、tokenUrl、userInfoUrl、normalizeUserInfo）
- **AND** 在 Provider 注册表中注册后即可使用

## MODIFIED Requirements

### Requirement: 用户注册流程
现有注册流程 SHALL 增加邮箱验证步骤。注册成功后发送验证邮件，未验证邮箱的用户登录时 SHALL 提示验证邮箱。SHALL 支持重新发送验证邮件。

### Requirement: OAuth 授权码流程
现有 OAuth 授权码流程 SHALL 扩展支持 PKCE 模式。SPA 和移动端应用使用 PKCE 时不需要 Client Secret，通过 code_verifier 验证。

### Requirement: 管理后台
现有管理后台 SHALL 新增安全策略、品牌化、邮件配置、事件管理、社会化登录配置等管理页面。SHALL 保持现有 UI 风格的一致性。

### Requirement: 数据库结构
现有数据库 SHALL 新增以下表：brands（品牌配置）、email_templates（邮件模板）、email_logs（邮件发送日志）、security_policies（安全策略）、events（事件记录）、webhooks（Webhook 配置）、webhook_logs（Webhook 发送日志）、oauth_provider_configs（社会化登录配置）。现有表 SHALL 增加 emailVerified 字段。

## REMOVED Requirements

### Requirement: Turnstile 验证码
**Reason**: 项目方向调整，验证码功能不在当前改造范围内
**Migration**: 保留现有 Turnstile Worker 代码但不集成到前端，后续可作为安全策略的一部分重新接入
