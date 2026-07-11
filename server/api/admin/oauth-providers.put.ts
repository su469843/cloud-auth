import { oauthProviderConfigs } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { getTemplate } from '../../utils/provider-registry'
import { encryptObject, decryptObject } from '../../utils/encryption'
import type { PlatformConfig } from '../../utils/provider-registry'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { providerKey, enabled, webConfig, mobileConfig } = body || {}

  // 校验 providerKey
  const template = getTemplate(providerKey)
  if (!template) {
    throw createError({
      statusCode: 400,
      message: `无效的 provider: ${providerKey}`
    })
  }

  const db = useDB(event)

  // 查找已有配置（用于保留未修改的 secret）
  const existing = await db.select().from(oauthProviderConfigs)
    .where(eq(oauthProviderConfigs.providerKey, providerKey))
    .limit(1)

  // 构建加密后的平台配置
  const buildEncryptedConfig = async (
    config: PlatformConfig | undefined,
    platform: 'web' | 'mobile'
  ): Promise<string | null> => {
    if (!config) return null

    // 如果 clientSecret 是掩码值（***结尾），说明用户没修改，保留原值
    let secretValue = config.clientSecret || ''
    if (secretValue.endsWith('***') && existing.length > 0) {
      const oldEncrypted = platform === 'web' ? existing[0]!.webConfig : existing[0]!.mobileConfig
      if (oldEncrypted) {
        try {
          const old = await decryptObject<PlatformConfig>(event, oldEncrypted)
          secretValue = old.clientSecret || ''
        } catch {
          // 解密失败，保留掩码值（可能导致登录失败，但不会崩溃）
        }
      }
    }

    // 填充模板默认值
    const fullConfig: PlatformConfig = {
      clientId: config.clientId || '',
      clientSecret: secretValue,
      redirectUri: config.redirectUri || '',
      responseType: config.responseType || template.defaultResponseType,
      grantType: config.grantType || template.defaultGrantType,
      tokenAuthMethod: config.tokenAuthMethod || template.defaultTokenAuthMethod,
      scopes: config.scopes || template.defaultScopes,
      authUrl: config.authUrl || undefined,
      tokenUrl: config.tokenUrl || undefined,
      userinfoUrl: config.userinfoUrl || undefined
    }
    return encryptObject(event, fullConfig)
  }

  // 分别处理 web/mobile 配置
  const encryptedWeb = webConfig !== undefined ? await buildEncryptedConfig(webConfig, 'web') : null
  const encryptedMobile = mobileConfig !== undefined ? await buildEncryptedConfig(mobileConfig, 'mobile') : null

  const now = Date.now()

  if (existing.length > 0) {
    // 更新
    const updateData: Record<string, unknown> = { updatedAt: now }
    if (enabled !== undefined) updateData.enabled = enabled ? 1 : 0
    if (encryptedWeb !== null) updateData.webConfig = encryptedWeb
    if (encryptedMobile !== null) updateData.mobileConfig = encryptedMobile

    await db.update(oauthProviderConfigs)
      .set(updateData as any)
      .where(eq(oauthProviderConfigs.providerKey, providerKey))
  } else {
    // 插入
    await db.insert(oauthProviderConfigs).values({
      id: providerKey,
      providerKey,
      providerName: template.name,
      enabled: enabled ? 1 : 0,
      webConfig: encryptedWeb,
      mobileConfig: encryptedMobile,
      createdAt: now,
      updatedAt: now
    } as any)
  }

  return {
    success: true,
    message: `${template.name} 配置已保存`
  }
})
