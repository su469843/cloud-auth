// Cloudflare Workers 运行时类型声明（用于 UI/边缘函数调用）
interface D1Database {
  prepare(sql: string): D1PreparedStatement
}
interface D1PreparedStatement {
  all<T = unknown>(...params: unknown[]): Promise<{ results: T[] }>
  first<T = unknown>(...params: unknown[]): Promise<T | null>
  run(...params: unknown[]): Promise<{ success: boolean }>
  bind(...params: unknown[]): D1PreparedStatement
}
interface KVNamespace {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>
  delete(key: string): Promise<void>
}
interface ExecutionContext {
  waitUntil(promise: Promise<void>): void
}
