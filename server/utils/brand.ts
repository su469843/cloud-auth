import type { H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import { brands, type Brand } from '../../drizzle/schema'
import { useDB } from './db'

// 品牌配置默认值（与 drizzle/schema.ts 中的 default 对齐）
const DEFAULT_BRAND: Brand = {
  id: 'default',
  appName: '统一认证中心',
  logoUrl: null,
  primaryColor: '#4f46e5',
  customCss: null,
  loginPageConfig: null,
  updatedAt: Date.now()
}

/**
 * 读取品牌配置（单行配置，id='default'）。
 * 若表或行不存在则返回默认值（fail-open，保证系统可用）。
 */
export const getBrandConfig = async (event: H3Event): Promise<Brand> => {
  try {
    const db = useDB(event)
    const result = await db.select().from(brands).where(eq(brands.id, 'default')).limit(1)
    if (result.length > 0) {
      return result[0]!
    }
  } catch (error) {
    console.error('Failed to load brand config:', error)
  }
  return { ...DEFAULT_BRAND }
}