import type { H3Event } from 'h3'

// 本地定义 Cookie 序列化选项类型，避免依赖 cookie-es 安装
interface CookieSerializeOptions {
  httpOnly?: boolean
  secure?: boolean
  sameSite?: boolean | 'lax' | 'strict' | 'none'
  path?: string
  maxAge?: number
  expires?: Date
  domain?: string
}

/**
 * 判断当前请求是否应使用 Secure cookie。
 *
 * 在 Cloudflare Pages 上 process.env.NODE_ENV 不一定可靠（nodejs_compat 的
 * process.env 是运行时 polyfill，NODE_ENV 不自动注入）。因此改用请求协议判断：
 * - Cloudflare 边缘始终通过 HTTPS 访问后端，x-forwarded-proto 为 'https'
 * - 本地开发 http 时返回 false，保证登录可用
 *
 * 使用此函数而非硬编码 secure: true，避免 setCookie 与 deleteCookie 的
 * secure 标志不一致导致浏览器创建重复 cookie 而非删除原 cookie 的问题。
 */
export const isSecureRequest = (event: H3Event): boolean => {
  // Cloudflare 边缘会将原始协议通过 x-forwarded-proto 传递
  const proto = getHeader(event, 'x-forwarded-proto')
  if (proto === 'https') return true
  // 兜底：NODE_ENV 在 Nuxt 构建时可能被内联为 'production'
  if (process.env.NODE_ENV === 'production') return true
  return false
}

/**
 * 返回 setCookie/deleteCookie 通用选项，确保全项目一致。
 * 所有 cookie 操作必须包含 path: '/' 避免作用域被限定到子路径。
 */
export const cookieOptions = (event: H3Event, maxAge?: number): CookieSerializeOptions => {
  const opts: CookieSerializeOptions = {
    httpOnly: true,
    secure: isSecureRequest(event),
    sameSite: 'lax',
    path: '/'
  }
  if (maxAge !== undefined) {
    opts.maxAge = maxAge
  }
  return opts
}
