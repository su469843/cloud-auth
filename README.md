<div align="center">

<img src="/logo.png" alt="Cloud Auth" width="120" height="120" />

# Cloud Auth

轻量级统一认证中心，基于 Cloudflare 全栈部署，开箱即用

[![Nuxt](https://img.shields.io/badge/Nuxt-4-00DC82?logo=nuxt.js&logoColor=white)](https://nuxt.com)
[![Vue](https://img.shields.io/badge/Vue-3-4FC08D?logo=vue.js&logoColor=white)](https://vuejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages-F38020?logo=cloudflare&logoColor=white)](https://pages.cloudflare.com)
[![D1](https://img.shields.io/badge/Cloudflare-D1-F38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/d1)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.37-C5A6E8?logo=drizzle&logoColor=white)](https://orm.drizzle.team)
[![License](https://img.shields.io/badge/License-Apache_2.0-D22128?logo=apache&logoColor=white)](./LICENSE)

</div>

---

## 项目简介

Cloud Auth 是一个轻量级的统一认证中心（SSO），实现了 OAuth 2.0 授权码模式，让你可以快速为多个应用提供统一登录服务。

市面上已有很多认证项目，但部署往往比较繁琐——需要服务器、配置数据库、安装依赖、配置反向代理……对个人开发者、小学生或者中小型企业来说，门槛不低。

Cloud Auth 的目标：**部署到 Cloudflare，零服务器，一条命令上线**。擅长使用 Cloudflare 的用户，可以像部署一个普通 Worker 一样把认证中心跑起来。

## 功能特性

- **OAuth 2.0 授权码模式** — 标准协议，支持授权码换 Token、刷新 Token、撤销 Token
- **用户管理** — 注册、登录、启用/禁用、角色划分（user / admin）
- **应用管理** — 创建 OAuth 客户端，管理回调地址、权限范围
- **管理后台** — 仪表盘统计、用户 CRUD、应用 CRUD、登录日志查询
- **登录限流** — 基于 KV 的 IP 限流，防止暴力破解
- **安全认证** — PBKDF2 密码哈希、JWT (HS256)、HttpOnly Cookie
- **登录日志** — 记录每次登录的 IP、UA、类型、成功/失败状态

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端框架 | [Nuxt 4](https://nuxt.com) + [Vue 3](https://vuejs.org) | SSR + SPA 混合渲染 |
| 样式 | [Tailwind CSS](https://tailwindcss.com) | 原子化 CSS |
| 运行时 | [Cloudflare Pages](https://pages.cloudflare.com) | 边缘计算，零服务器 |
| 数据库 | [Cloudflare D1](https://developers.cloudflare.com/d1) | Serverless SQLite |
| 缓存/KV | [Cloudflare KV](https://developers.cloudflare.com/kv) | 限流计数、临时数据 |
| ORM | [Drizzle ORM](https://orm.drizzle.team) | 类型安全的 SQL 查询 |
| 认证 | JWT (HS256) + PBKDF2 | Web Crypto API 实现 |
| 语言 | [TypeScript](https://www.typescriptlang.org) | 全栈类型安全 |
| 部署工具 | [Wrangler](https://developers.cloudflare.com/workers/wrangler) | Cloudflare CLI |

## 项目结构

```
cloud-auth/
├── app/                    # Nuxt app 配置
├── assets/css/             # 全局样式 (Tailwind)
├── drizzle/
│   ├── schema.ts           # 数据库表定义
│   └── migrations/         # 数据库迁移文件
├── layouts/                # 布局组件
│   ├── admin.vue           # 管理后台布局
│   └── default.vue         # 默认布局
├── pages/
│   ├── admin/
│   │   ├── index.vue       # 仪表盘
│   │   ├── clients.vue     # 应用管理
│   │   ├── users.vue       # 用户管理
│   │   └── logs.vue        # 登录日志
│   ├── oauth/
│   │   └── authorize.vue   # 授权确认页
│   ├── index.vue           # 首页
│   └── login.vue           # 登录页
├── server/
│   ├── api/
│   │   ├── admin/          # 管理后台 API
│   │   ├── auth/           # 认证 API (登录/注册/登出/会话)
│   │   └── oauth/          # OAuth API (授权/Token/用户信息/撤销)
│   ├── middleware/
│   │   ├── admin.ts        # 管理员鉴权
│   │   ├── auth.ts         # 登录鉴权
│   │   └── ratelimit.ts    # 登录限流
│   └── utils/
│       ├── crypto.ts       # 密码哈希 & ID/Token 生成
│       ├── db.ts           # Drizzle 数据库连接
│       ├── jwt.ts          # JWT 签发 & 验证
│       └── logger.ts       # 登录日志记录
├── workers/
│   └── auth-test/          # 独立 Worker 测试端
├── drizzle.config.ts       # Drizzle Kit 配置
├── nuxt.config.ts          # Nuxt 配置
├── wrangler.toml           # Cloudflare Pages 配置
└── init-user.sql           # 初始化管理员 SQL
```

## 快速部署

### 前置条件

- 一个 [Cloudflare 账号](https://dash.cloudflare.com/sign-up)
- 安装 [Node.js](https://nodejs.org) >= 18
- 安装 [pnpm](https://pnpm.io)

### 1. 克隆项目

```bash
git clone https://github.com/your-username/cloud-auth.git
cd cloud-auth
pnpm install
```

### 2. 创建 D1 数据库

```bash
# 登录 Cloudflare
npx wrangler login

# 创建 D1 数据库
npx wrangler d1 create sso-db
```

执行后会输出 `database_id`，将其填入 `wrangler.toml`：

```toml
[[d1_databases]]
binding = "sso_db"
database_name = "sso-db"
database_id = "<你的 database_id>"
```

### 3. 创建 KV 命名空间

```bash
npx wrangler kv namespace create sso_kv
```

将输出的 `id` 填入 `wrangler.toml`：

```toml
[[kv_namespaces]]
binding = "sso_kv"
id = "<你的 kv_namespace_id>"
```

### 4. 生成数据库表 & 初始化数据

```bash
# 生成迁移文件
pnpm db:generate

# 执行迁移
pnpm db:migrate
```

然后在 D1 控制台（或使用 wrangler d1 execute）执行初始化 SQL，创建管理员账户：

```bash
npx wrangler d1 execute sso-db --remote --command="$(cat init-user.sql)"
```

默认管理员账号：`admin` / `admin123`，**部署后请立即修改密码**。

### 5. 配置环境变量

修改 `wrangler.toml` 中的 `JWT_SECRET`：

```toml
[vars]
JWT_SECRET = "替换为一个强随机字符串"
```

### 6. 本地开发

```bash
pnpm dev
```

访问 `http://localhost:3000` 即可。

### 7. 部署到 Cloudflare Pages

```bash
pnpm deploy
```

部署完成后，在 Cloudflare Dashboard 中为 Pages 项目绑定 D1 和 KV：

1. 进入 Pages 项目 → Settings → Functions → Bindings
2. 添加 D1 绑定：变量名 `sso_db`，选择你创建的数据库
3. 添加 KV 绑定：变量名 `sso_kv`，选择你创建的命名空间

同时在 Pages 项目的环境变量中设置：

| 变量名 | 值 |
|--------|-----|
| `JWT_SECRET` | 你的 JWT 密钥 |
| `NUXT_PUBLIC_BASE_URL` | 你的部署域名，如 `https://auth.example.com` |

## 使用指南

### 登录管理后台

1. 访问 `/login`，使用管理员账号登录
2. 登录后自动跳转到 `/admin` 仪表盘

### 创建 OAuth 应用

1. 进入 **应用管理** 页面
2. 点击 **创建应用**
3. 填写应用名称、回调地址等信息
4. 创建成功后，系统会返回 `Client ID` 和 `Client Secret`，请妥善保存

### 接入第三方应用

你的应用可以通过标准 OAuth 2.0 授权码模式接入 Cloud Auth：

**1. 引导用户授权**

```
GET https://your-auth-domain/oauth/authorize?client_id=YOUR_CLIENT_ID&redirect_uri=YOUR_REDIRECT_URI&state=RANDOM_STATE&scope=basic
```

用户登录后会看到授权确认页面，同意后跳转回你的回调地址并携带授权码。

**2. 用授权码换取 Token**

```bash
POST https://your-auth-domain/api/oauth/token
Content-Type: application/json

{
  "grant_type": "authorization_code",
  "code": "授权码",
  "client_id": "YOUR_CLIENT_ID",
  "client_secret": "YOUR_CLIENT_SECRET",
  "redirect_uri": "YOUR_REDIRECT_URI"
}
```

返回：

```json
{
  "access_token": "...",
  "refresh_token": "...",
  "expires_in": 7200,
  "token_type": "Bearer",
  "scope": "basic"
}
```

**3. 获取用户信息**

```bash
GET https://your-auth-domain/api/oauth/userinfo
Authorization: Bearer <access_token>
```

返回：

```json
{
  "id": "用户ID",
  "username": "用户名",
  "nickname": "昵称",
  "email": "邮箱（scope 包含 email 时返回）",
  "avatar_url": "头像地址"
}
```

**4. 刷新 Token**

```bash
POST https://your-auth-domain/api/oauth/token
Content-Type: application/json

{
  "grant_type": "refresh_token",
  "refresh_token": "刷新令牌",
  "client_id": "YOUR_CLIENT_ID",
  "client_secret": "YOUR_CLIENT_SECRET"
}
```

**5. 撤销 Token**

```bash
POST https://your-auth-domain/api/oauth/revoke
Content-Type: application/json

{
  "token": "access_token 或 refresh_token",
  "client_id": "YOUR_CLIENT_ID",
  "client_secret": "YOUR_CLIENT_SECRET"
}
```

### 权限范围（Scope）

| Scope | 说明 |
|-------|------|
| `basic` | 基本信息（用户名、昵称、ID） |
| `email` | 在 basic 基础上额外返回邮箱 |

## API 总览

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/login` | 用户登录 |
| POST | `/api/auth/register` | 用户注册 |
| POST | `/api/auth/logout` | 退出登录 |
| GET | `/api/auth/session` | 获取当前会话 |
| GET | `/api/oauth/authorize` | 获取授权信息 |
| POST | `/api/oauth/authorize` | 确认/拒绝授权 |
| POST | `/api/oauth/token` | 换取/刷新 Token |
| GET | `/api/oauth/userinfo` | 获取用户信息 |
| POST | `/api/oauth/revoke` | 撤销 Token |
| GET | `/api/admin/stats` | 仪表盘统计 |
| GET/POST/PATCH/DELETE | `/api/admin/users` | 用户 CRUD |
| GET/POST/PATCH/DELETE | `/api/admin/clients` | 应用 CRUD |
| GET | `/api/admin/logs` | 登录日志查询 |

## 常见问题

**Q: 本地开发时报 KV/D1 相关错误？**

A: 本地开发时需要使用 `npx wrangler pages dev` 来模拟 Cloudflare 环境，或确保 `pnpm dev` 启动时能正确加载 wrangler 的本地模拟。

**Q: 如何修改管理员密码？**

A: 登录管理后台后，在用户管理页面编辑管理员用户即可修改密码。也可通过 D1 控制台直接修改。

**Q: 忘记密码怎么办？**

A: 可以通过 `generate-password.mjs` 脚本生成新的密码哈希，然后在 D1 控制台中更新 `password_hash` 字段。

**Q: 支持哪些 OAuth 模式？**

A: 目前支持授权码模式（Authorization Code）和刷新令牌模式（Refresh Token），这是最常用、最安全的两种模式。

## License

[Apache License 2.0](./LICENSE)
