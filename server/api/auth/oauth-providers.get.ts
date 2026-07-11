import { oauthProviderConfigs } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { PROVIDER_TEMPLATES } from '../../utils/provider-registry'
import { eq } from 'drizzle-orm'

// 公开 API：返回启用的社会化登录 provider 列表（供登录页使用）
// 不暴露 clientSecret，仅返回 key/name/icon/enabled 状态
export default defineEventHandler(async (event) => {
  const db = useDB(event)

  // 从数据库读取已启用的 provider
  const dbConfigs = await db.select().from(oauthProviderConfigs).where(eq(oauthProviderConfigs.enabled, 1))
  const dbMap = new Map(dbConfigs.map(c => [c.providerKey, c]))

  // 合并模板信息
  return PROVIDER_TEMPLATES
    .filter(template => {
      const dbConfig = dbMap.get(template.key)
      // 已启用且至少配置了一个平台
      return dbConfig && (dbConfig.webConfig || dbConfig.mobileConfig)
    })
    .map(template => {
      const dbConfig = dbMap.get(template.key)!
      return {
        key: template.key,
        name: template.name,
        icon: template.icon,
        color: template.color,
        supportsWeb: template.supportsWeb,
        supportsMobile: template.supportsMobile,
        hasWebConfig: !!dbConfig.webConfig,
        hasMobileConfig: !!dbConfig.mobileConfig
      }
    })
})
