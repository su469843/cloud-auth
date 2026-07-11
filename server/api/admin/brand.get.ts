import { getBrandConfig } from '../../utils/brand'

export default defineEventHandler(async (event) => {
  const brand = await getBrandConfig(event)

  return {
    appName: brand.appName ?? '统一认证中心',
    logoUrl: brand.logoUrl ?? null,
    primaryColor: brand.primaryColor ?? '#4f46e5',
    customCss: brand.customCss ?? null,
    loginPageConfig: brand.loginPageConfig ?? null,
    updatedAt: brand.updatedAt
  }
})