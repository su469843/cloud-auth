# cloud-auth 安全最佳实践评估报告

**评估日期**：2026-07-10
**评估范围**：`d:\cloud-auth` 全项目（前端 Vue 3 + 后端 Nuxt 3 Nitro + Cloudflare Workers）
**参考标准**：Vue.js Web Security Spec、Next.js Web Security Spec、Frontend JS/TS Security Spec

---

## 执行摘要

本项目是一个基于 Nuxt 3 + Cloudflare Pages 的统一认证中心（SSO），处理用户认证、OAuth 2.0 授权码流程和管理员操作。经系统扫描，项目在多数方面安全实践良好：无 XSS 向量（无 v-html/innerHTML）、token 通过 httpOnly cookie 存储、SQL 注入防护到位（Drizzle ORM 参数化查询）、JWT 校验完整（alg/typ 校验 + 过期检查）、PBKDF2 迭代次数达标（600000 次）、密码字段不暴露于 API 响应、密钥未硬编码。

但存在 **2 个高危**、**4 个中危**、**4 个低危** 共 10 项安全发现，集中在 CSRF 防护不完整、速率限制缺口、输入验证不足和缺少 CSP 安全头等方面。建议按优先级依次修复。

---

## 高危（High）

### SEC-001：`/api/oauth/token` password 授权模式无限流、无 Turnstile、无密码长度校验

**影响声明**：攻击者获取任意有效的 client_id/client_secret 后，可对此端点进行无限速密码暴力破解，完全绕过 `/api/auth/login` 的限流和 Turnstile 防护。

- **位置**：`server/api/oauth/token.post.ts:193-268`
- **证据**：
```ts
// 第 193-201 行：直接进入密码验证，无 rate limit、无 Turnstile
if (grant_type === 'password') {
  const { username, password, scope } = body
  if (!username || !password) { ... }
  // 第 225 行：直接 verifyPassword，无 isPasswordTooLong 校验
  const isValid = await verifyPassword(password, foundUser.passwordHash)
```
- **根因**：`server/middleware/ratelimit.ts:27-29` 仅对 `/api/auth/login` 和 `/api/auth/register` 限流，未覆盖 `/api/oauth/token`。此端点允许外部后端用 `grant_type=password` 换取 token，但缺失与 `login.post.ts` 同等强度的防护。
- **规则参考**：NEXT-DOS-001（Rate limiting for abuse-prone endpoints）
- **修复建议**：
  1. 将 `/api/oauth/token` 的 password 授权模式纳入速率限制（按 IP + username 维度）
  2. 在 `verifyPassword` 调用前添加 `isPasswordTooLong(password)` 校验
  3. 考虑要求外部后端传入 Turnstile token 或额外的 API key 鉴权

### SEC-002：全站缺少 CSP 及安全响应头

**影响声明**：应用完全没有 Content-Security-Policy，缺少 XSS 纵深防御、点击劫持防护和 MIME 嗅探防护，一旦出现任何 XSS 漏洞将无第二道防线。

- **位置**：`nuxt.config.ts:55-60`（routeRules 仅配置 ssr，无 headers）、`dist/_headers`（仅 cache-control）
- **证据**：
```ts
// nuxt.config.ts 第 55-60 行：无任何安全头配置
routeRules: {
  '/admin/**': { ssr: true },
  '/oauth/**': { ssr: true },
  '/login': { ssr: true },
  '/register': { ssr: true }
}
```
- **根因**：项目未在 `nuxt.config.ts` 的 `routeRules` 中配置 `headers`，也未在 `public/_headers` 中设置安全响应头。服务端代码中无 `setHeader` 调用设置安全头。
- **规则参考**：VUE-HEADERS-001、NEXT-HEADERS-001、NEXT-CSP-001、JS-CSP-001
- **修复建议**：在 `nuxt.config.ts` 的 `routeRules` 中添加全局安全头，或在 `public/_headers` 中配置：
  ```
  Content-Security-Policy: default-src 'self'; script-src 'self' https://challenges.cloudflare.com; ...
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  ```

---

## 中危（Medium）

### SEC-003：admin 及 auth 状态变更端点缺少 CSRF token / Origin 校验

- **位置**：以下端点均使用 cookie 认证但无 CSRF 防护：
  - `server/api/admin/clients.post.ts:6`
  - `server/api/admin/clients.patch.ts:5`
  - `server/api/admin/clients.delete.ts:5`
  - `server/api/admin/users.post.ts:6`
  - `server/api/admin/users.patch.ts:6`
  - `server/api/admin/users.delete.ts:5`
  - `server/api/auth/logout.post.ts:5`
- **证据**（`clients.post.ts:6-8`）：
```ts
export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  // 直接处理，无 Origin/Referer/CSRF token 校验
```
- **根因**：认证 cookie 虽设置了 `sameSite: 'lax'`，但无显式 CSRF token 或 Origin 头校验作为纵深防御。对比 `authorize.post.ts:28-50` 已正确实现 CSRF token 机制，说明项目有能力但未在其余端点应用。SameSite=Lax 不防御同站/子域请求。
- **规则参考**：NEXT-CSRF-001、VUE-CSRF-001
- **修复建议**：为 admin 写操作添加 CSRF token（复用 authorize 的 KV token 机制）或在服务端中间件中校验 `Origin`/`Referer` 头。

### SEC-004：admin 端点密码无长度校验、role 无白名单、email 无格式校验

- **位置**：
  - `server/api/admin/users.post.ts:30`（`hashPassword(password)` 无 `isPasswordTooLong`）
  - `server/api/admin/users.post.ts:40`（`role: role || 'user'` 无白名单）
  - `server/api/admin/users.patch.ts:47`（`hashPassword(password)` 无长度校验）
  - `server/api/admin/users.patch.ts:59`（`role` 直接写入）
- **证据**（`users.post.ts:29-41`）：
```ts
const hashedPassword = await hashPassword(password) // 无 isPasswordTooLong
// ...
role: role || 'user'  // 无 'admin'|'user' 白名单
```
- **根因**：对比 `login.post.ts:34` 有 `isPasswordTooLong` 校验、`register.post.ts:61` 有 `isValidEmail` 校验，admin 端点未对齐这些检查。超长密码（如 1MB）会导致 PBKDF2 消耗大量 CPU，构成 DoS。`role` 可传入任意字符串破坏数据完整性。
- **规则参考**：NEXT-INPUT-001（Runtime input validation is mandatory）
- **修复建议**：
  1. 在 `hashPassword` 调用前添加 `isPasswordTooLong(password)` 校验
  2. 对 `role` 添加 `['admin', 'user']` 白名单校验
  3. 对 `email` 添加格式校验（复用 `register.post.ts` 的逻辑）

### SEC-005：OAuth 客户端 redirectUri 无 URL 格式校验

- **位置**：
  - `server/api/admin/clients.post.ts:32`（`redirectUri` 直接存入数据库）
  - `server/api/admin/clients.patch.ts`（同样无校验）
- **证据**（`clients.post.ts:8-32`）：
```ts
const { name, description, redirectUri, homepage, scope, enabled } = body
if (!name || !redirectUri) { ... }
// redirectUri 可为任意字符串（如 javascript:alert(1)），直接存入数据库
redirectUri,
```
- **根因**：`redirectUri` 仅校验非空，未验证 URL 格式和协议。虽然仅管理员可创建，但若管理员账号被 CSRF（SEC-003）利用，可注册恶意回调地址，后续 OAuth 授权码将被重定向到攻击者控制地址。
- **规则参考**：NEXT-INPUT-001、NEXT-REDIRECT-001
- **修复建议**：在存入数据库前用 `new URL(redirectUri)` 解析，仅允许 `http:` 或 `https:` 协议，并验证 hostname 非空。

### SEC-006：auth-test Worker CORS 配置过于宽松

- **位置**：`workers/auth-test/index.ts:7-11`
- **证据**：
```ts
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
}
```
- **根因**：`/api/admin/*` 是用 Bearer JWT 鉴权的管理接口，返回用户列表和统计数据，却使用 `ACAO: *` 允许任意来源读取响应。任意网站只要拿到 token 即可跨域读取这些敏感数据。
- **规则参考**：NEXT-CORS-001（CORS must be explicit and least-privilege）
- **修复建议**：将 `Access-Control-Allow-Origin` 改为前端实际来源白名单（如 `https://your-domain.pages.dev`）。

---

## 低危（Low）

### SEC-007：OAuth callback 反射用户输入到错误消息

- **位置**：`server/api/auth/oauth/[provider]/callback.get.ts:38-42`
- **证据**：
```ts
const { code, state, error: oauthError } = query
if (oauthError) {
  throw createError({
    statusCode: 400,
    message: `OAuth 授权失败: ${oauthError}`  // 反射 query 参数
  })
}
```
- **根因**：`oauthError` 来自 URL query 参数，未经清洗直接拼入错误消息。若前端将此消息渲染为 HTML 且未转义，可能导致反射型 XSS。当前前端 Vue 使用 `{{ }}` 插值会自动转义，风险较低。
- **规则参考**：NEXT-ERROR-001、VUE-XSS-001
- **修复建议**：对 `oauthError` 进行清洗（仅允许字母数字和有限标点），或返回固定错误消息。

### SEC-008：logout 端点无认证校验

- **位置**：`server/api/auth/logout.post.ts:5-30`
- **证据**：整个 handler 未校验调用者是否已登录，直接读取 cookie 并删除。
- **根因**：未认证用户可调用此端点。实际危害有限（仅删除 cookie），但不符合最小权限原则。
- **规则参考**：NEXT-AUTH-001
- **修复建议**：可选——在 handler 开头校验 `event.context.user` 是否存在，或依赖 SameSite=Lax 的跨站防护即可。

### SEC-009：turnstile-siteverify Worker 无来源限制、remoteip 无格式校验

- **位置**：`workers/turnstile-siteverify/index.ts:5-9`、`index.ts:31`
- **证据**：
```ts
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',  // 任意来源可调用
  // ...
}
// 第 31 行：remoteip 来自用户输入，未做 IP 格式校验
if (remoteip) formData.append('remoteip', remoteip)
```
- **根因**：该 Worker 是公开代理（前端需直接调用），`ACAO: *` 在此场景下合理，但任意网站都能调用本项目的 Turnstile secret 进行校验。实际危害有限（Turnstile token 站点绑定）。`remoteip` 无格式校验。
- **规则参考**：NEXT-CORS-001
- **修复建议**：可选——将 `ACAO` 收紧为实际前端来源；对 `remoteip` 添加 IPv4/IPv6 格式校验。

### SEC-010：authorize.vue 前端未对 redirectUrl 做协议二次校验

- **位置**：`pages/oauth/authorize.vue:109-111`、`134-136`
- **证据**：
```ts
if (response.redirectUrl) {
  window.location.href = response.redirectUrl  // 未校验协议
}
```
- **根因**：`redirectUrl` 来自同源 API 响应，服务端已校验为预注册回调地址。但前端在赋值前未对协议做二次校验（如强制 `https:`），完全依赖服务端。属纵深防御观察项，当前不可利用。
- **规则参考**：VUE-XSS-004、JS-URL-001
- **修复建议**：可选——在前端 `window.location.href` 赋值前校验 `new URL(response.redirectUrl).protocol === 'https:'`。

---

## 已检查且确认安全的项

| 检查项 | 结果 |
|--------|------|
| SQL 注入 | 安全 — Drizzle ORM 参数化查询，LIKE 通配符已转义 |
| XSS（v-html/innerHTML/document.write） | 安全 — 全项目无使用，Vue 自动转义 |
| Token 存储 | 安全 — httpOnly cookie，无 localStorage |
| Open Redirect | 安全 — isSafeRedirect 校验 + 服务端回调地址严格匹配 |
| SSRF | 安全 — fetch URL 均来自硬编码配置 |
| JWT 校验 | 安全 — alg/typ 校验 + 过期检查 + 密钥长度校验 |
| 密码哈希 | 安全 — PBKDF2-SHA256 600000 次迭代 |
| 密钥泄露 | 安全 — 密钥从环境变量读取，未硬编码 |
| 密码字段暴露 | 安全 — API 响应显式排除 password_hash |
| admin 路由鉴权 | 安全 — 服务端中间件强制 admin 角色校验 |
| Cookie 安全属性 | 安全 — httpOnly + secure + sameSite + path |
| 依赖版本 | 安全 — Nuxt 4.x、Vue 3.5.x、Drizzle 0.37 均为当前版本 |

---

## 修复优先级建议

1. **SEC-001**（高危）— 为 oauth/token password 授权添加限流和密码长度校验
2. **SEC-002**（高危）— 添加 CSP 及安全响应头
3. **SEC-003**（中危）— 为 admin 写操作添加 CSRF token 或 Origin 校验
4. **SEC-004**（中危）— 为 admin 端点添加输入验证
5. **SEC-005**（中危）— 为 redirectUri 添加 URL 格式校验
6. **SEC-006**（中危）— 收紧 auth-test Worker CORS
7. SEC-007 至 SEC-010（低危）— 按需修复
