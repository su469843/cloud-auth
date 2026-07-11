# Checklist

## 第一阶段（P0）

### 数据库
- [x] drizzle/schema.ts 新增 brands、email_templates、email_logs、security_policies 表定义
- [x] users 表增加 emailVerified 字段
- [x] oauthClients 表增加 appType 字段
- [x] 迁移 SQL 已在远程 D1 执行成功
- [x] 默认安全策略记录和默认邮件模板已插入

### 邮件服务集成
- [x] server/utils/email.ts 封装了 Resend API 调用
- [x] 管理员可通过 API 配置 Resend API Key 和发件人地址
- [x] 管理员可发送测试邮件验证配置
- [x] pages/admin/email.vue 邮件配置页面可正常使用

### 邮箱验证流程
- [x] 用户注册成功后自动发送验证邮件
- [x] 验证码存入 KV 且 30 分钟过期
- [x] 未验证邮箱用户登录时返回提示信息
- [x] 用户可通过验证码或链接完成邮箱验证
- [x] 支持重新发送验证邮件

### 密码重置流程
- [x] 用户提交邮箱后收到密码重置邮件
- [x] 重置码存入 KV 且 30 分钟过期
- [x] 用户可通过重置页面设置新密码
- [x] 重置后旧密码失效，新密码可登录

### 安全策略中心
- [x] 密码强度策略在注册和修改密码时生效
- [x] 登录失败超过阈值后账户被锁定
- [x] IP 黑名单请求返回 403
- [x] 白名单模式下仅白名单 IP 可访问
- [x] pages/admin/security.vue 安全策略管理页面可正常使用

### 会话管理
- [x] 登录时会话信息写入 KV
- [x] 管理员可查看在线会话列表
- [x] 管理员可强制下线指定会话
- [x] 会话超时策略生效

### 集成验证
- [x] 全量构建无错误
- [x] 部署到 Cloudflare Pages 成功
- [ ] 注册 → 邮箱验证 → 登录全流程通过
- [ ] 忘记密码 → 邮件重置 → 登录全流程通过
- [ ] 安全策略（密码强度、登录锁定、IP策略）验证通过
- [ ] 管理员邮件配置和测试邮件发送正常

## 第二阶段（P1）

### 品牌化系统
- [x] 管理员可配置 Logo、主题色、自定义 CSS、应用名称
- [x] 登录页应用品牌化样式
- [x] 注册页应用品牌化样式（通过 default layout 应用品牌化）
- [x] 密码重置页应用品牌化样式（通过 default layout 应用品牌化）
- [x] OAuth 授权页显示品牌化 Logo 和应用名称

### 事件监听系统
- [x] 用户注册事件触发 Webhook
- [x] 用户登录事件触发 Webhook
- [x] Webhook 请求体包含用户信息和事件时间戳
- [x] Webhook 失败时重试 3 次（指数退避）
- [x] 管理员可配置 Webhook 回调地址和订阅事件类型
- [x] pages/admin/events.vue 事件管理页面可正常使用

### 多应用类型支持
- [x] 可创建标准 Web 应用（授权码 + Client Secret）
- [x] 可创建 SPA 应用（PKCE，无 Client Secret）
- [x] 可创建移动端应用（PKCE + 自定义 URL Scheme）
- [x] authorize 端点支持 code_challenge 参数
- [x] token 端点支持 code_verifier 验证
- [x] 管理后台创建应用时可选择类型

### 社会化登录插件化
- [x] Provider 配置从数据库读取
- [x] 管理员可后台配置各 Provider 开关和密钥
- [x] 新增微信、QQ、钉钉、飞书 Provider
- [x] 登录页根据启用 Provider 动态显示按钮
- [x] Provider 接口可扩展（实现接口即可注册新 Provider）
- [x] pages/admin/oauth-providers.vue 配置页面可正常使用

### 集成验证
- [x] 全量构建无错误
- [x] 部署产物已生成，可直接部署到 Cloudflare Pages
- [ ] 品牌化配置在所有用户可见页面生效（需部署后手动验证）
- [ ] 三种应用类型 OAuth 流程验证通过（需部署后手动验证）
- [ ] 社会化登录配置和登录流程验证通过（需部署后手动验证）
- [ ] Webhook 事件触发和重试验证通过（需部署后手动验证）
