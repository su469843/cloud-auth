import { brands } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { getBrandConfig } from '../../utils/brand'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  const appName = typeof body?.appName === 'string' && body.appName.trim()
    ? body.appName.trim()
    : '统一认证中心'

  const logoUrl = typeof body?.logoUrl === 'string' && body.logoUrl.trim()
    ? body.logoUrl.trim()
    : null

  const primaryColor = typeof body?.primaryColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.primaryColor.trim())
    ? body.primaryColor.trim()
    : '#4f46e5'

  const customCss = typeof body?.customCss === 'string' && body.customCss.trim()
    ? body.customCss.trim()
    : null

  const loginPageConfig = typeof body?.loginPageConfig === 'string' && body.loginPageConfig.trim()
    ? body.loginPageConfig.trim()
    : null

  const db = useDB(event)

  // upsert：存在则更新，不存在则插入
  await db
    .insert(brands)
    .values({
      id: 'default',
      appName,
      logoUrl,
      primaryColor,
      customCss,
      loginPageConfig,
      updatedAt: Date.now()
    })
    .onConflictDoUpdate({
      target: brands.id,
      set: {
        appName,
        logoUrl,
        primaryColor,
        customCss,
        loginPageConfig,
        updatedAt: Date.now()
      }
    })

  // 返回更新后的配置
  const brand = await getBrandConfig(event)

  return {
    success: true,
    message: '品牌配置已更新',
    brand: {
      appName: brand.appName ?? '统一认证中心',
      logoUrl: brand.logoUrl ?? null,
      primaryColor: brand.primaryColor ?? '#4f46e5',
      customCss: brand.customCss ?? null,
      loginPageConfig: brand.loginPageConfig ?? null,
      updatedAt: brand.updatedAt
    }
  }
})