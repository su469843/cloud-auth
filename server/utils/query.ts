import { sql } from 'drizzle-orm'

// 列表每页最大条数上限，防止一次返回过多数据
const MAX_LIMIT = 100
const DEFAULT_LIMIT = 20

/**
 * 钳制分页 limit 参数到合理范围 [1, 100]，默认 20。
 */
export const clampLimit = (raw: unknown): number => {
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 1) return DEFAULT_LIMIT
  return Math.min(Math.floor(n), MAX_LIMIT)
}

/**
 * 钳制页码，最小 1。
 */
export const clampPage = (raw: unknown): number => {
  const n = Number(raw)
  if (!Number.isFinite(n) || n < 1) return 1
  return Math.floor(n)
}

/**
 * 转义 SQL LIKE 通配符（%、_、\），避免用户输入干扰模式匹配。
 */
export const escapeLike = (str: string): string => {
  return str.replace(/[%_\\]/g, (m) => '\\' + m)
}

/**
 * COUNT(*) 聚合表达式，配合 db.select({ count: countSql() }).from(table) 使用。
 */
export const countSql = () => sql<number>`count(*)`
