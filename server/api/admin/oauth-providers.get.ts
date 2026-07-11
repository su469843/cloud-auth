import { oauthProviderConfigs } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { PROVIDER_TEMPLATES } from '../../utils/provider-registry'
import { decryptObject } from '../../utils/encryption'
import type { PlatformConfig } from '../../utils/provider-registry'

export default defineEventHandler(async (event) => {
  const db = useDB(event)

  // 从数据库读取所有已配置的 provider
  const dbConfigs = await db.select().from(oauthProviderConfigs)
  const dbMap = new Map(dbConfigs.map(c => [c.providerKey, c]))

  // 合并模板和数据库配置
  const results = []
  for (const template of PROVIDER_TEMPLATES) {
    const dbConfig = dbMap.get(template.key)

    // 返回时隐藏 secret（仅返回是否已配置）
    let webConfig: Partial<PlatformConfig> | null = null
    let mobileConfig: Partial<PlatformConfig> | null = null

    if (dbConfig?.webConfig) {
      try {
        const decrypted = await decryptObject<PlatformConfig>(event, dbConfig.webConfig)
        webConfig = {
          clientId: decrypted.clientId || '',
          clientSecret: decrypted.clientSecret ? `${decrypted.clientSecret.slice(0, 4)}***` : '',
          redirectUri: decrypted.redirectUri || '',
          responseType: decrypted.responseType || template.defaultResponseType,
          grantType: decrypted.grantType || template.defaultGrantType,
          tokenAuthMethod: decrypted.tokenAuthMethod || template.defaultTokenAuthMethod,
          scopes: decrypted.scopes || template.defaultScopes,
          authUrl: decrypted.authUrl || '',
          tokenUrl: decrypted.tokenUrl || '',
          userinfoUrl: decrypted.userinfoUrl || ''
        }
      } catch {
        webConfig = { clientId: '[解密失败]' }
      }
    }

    if (dbConfig?.mobileConfig) {
      try {
        const decrypted = await decryptObject<PlatformConfig>(event, dbConfig.mobileConfig)
        mobileConfig = {
          clientId: decrypted.clientId || '',
          clientSecret: decrypted.clientSecret ? `${decrypted.clientSecret.slice(0, 4)}***` : '',
          redirectUri: decrypted.redirectUri || '',
          responseType: decrypted.responseType || template.defaultResponseType,
          grantType: decrypted.grantType || template.defaultGrantType,
          tokenAuthMethod: decrypted.tokenAuthMethod || template.defaultTokenAuthMethod,
          scopes: decrypted.scopes || template.defaultScopes,
          authUrl: decrypted.authUrl || '',
          tokenUrl: decrypted.tokenUrl || '',
          userinfoUrl: decrypted.userinfoUrl || ''
        }
      } catch {
        mobileConfig = { clientId: '[解密失败]' }
      }
    }

    results.push({
      providerKey: template.key,
      providerName: template.name,
      icon: template.icon,
      color: template.color,
      category: template.category,
      supportsWeb: template.supportsWeb,
      supportsMobile: template.supportsMobile,
      docsUrl: template.docsUrl,
      // 默认值（供前端预填）
      defaults: {
        responseType: template.defaultResponseType,
        grantType: template.defaultGrantType,
        tokenAuthMethod: template.defaultTokenAuthMethod,
        scopes: template.defaultScopes,
        authUrl: template.defaultAuthUrl,
        tokenUrl: template.defaultTokenUrl,
        userinfoUrl: template.defaultUserinfoUrl
      },
      // 数据库配置状态
      enabled: dbConfig?.enabled === 1,
      webConfig,
      mobileConfig
    })
  }
  return results
})
