// OAuth 相关共享校验工具

/**
 * 校验重定向地址是否安全：仅允许相对路径（以 / 开头且不以 // 开头），拒绝一切绝对 URL，防开放重定向。
 */
export const isSafeRedirect = (target: string | undefined | null): boolean => {
  if (!target || typeof target !== 'string') return false
  if (!target.startsWith('/')) return false
  if (target.startsWith('//')) return false
  return true
}

/**
 * 将 scope 字符串按空格拆分为集合。
 */
const scopeToSet = (scope: string | null | undefined): Set<string> => {
  if (!scope) return new Set()
  return new Set(scope.split(/\s+/).filter(Boolean))
}

/**
 * 校验请求的 scope 是否为 client 已登记 scope 的子集。
 * 若 client 未登记 scope 或请求为空，则允许使用默认 scope。
 * 返回实际可授予的 scope 字符串。
 */
export const resolveScope = (requestedScope: string | undefined | null, allowedScope: string | null | undefined, defaultScope = 'basic'): string => {
  const allowed = scopeToSet(allowedScope)
  // client 未登记 scope，直接用默认
  if (allowed.size === 0) return defaultScope

  const requested = scopeToSet(requestedScope)
  if (requested.size === 0) return defaultScope

  // 请求的 scope 必须全部在允许范围内
  for (const s of requested) {
    if (!allowed.has(s)) {
      // 存在不允许的 scope，降级为默认
      return defaultScope
    }
  }
  return requestedScope as string
}

/**
 * 精确判断 scope 集合中是否包含某个 scope（按空格分隔，非子串匹配）。
 */
export const scopeIncludes = (scope: string | null | undefined, required: string): boolean => {
  return scopeToSet(scope).has(required)
}
