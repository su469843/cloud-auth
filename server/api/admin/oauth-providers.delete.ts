import { oauthProviderConfigs } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { providerKey, platform } = query

  if (!providerKey) {
    throw createError({ statusCode: 400, message: '缺少 providerKey 参数' })
  }

  const db = useDB(event)

  if (platform === 'web' || platform === 'mobile') {
    // 仅清除指定平台的配置
    const existing = await db.select().from(oauthProviderConfigs)
      .where(eq(oauthProviderConfigs.providerKey, providerKey as string))
      .limit(1)

    if (existing.length === 0) {
      return { success: true, message: '配置不存在' }
    }

    const updateData: Record<string, unknown> = { updatedAt: Date.now() }
    if (platform === 'web') updateData.webConfig = null
    else updateData.mobileConfig = null

    await db.update(oauthProviderConfigs)
      .set(updateData as any)
      .where(eq(oauthProviderConfigs.providerKey, providerKey as string))

    return { success: true, message: `${platform} 配置已清除` }
  } else {
    // 删除整条记录
    await db.delete(oauthProviderConfigs)
      .where(eq(oauthProviderConfigs.providerKey, providerKey as string))

    return { success: true, message: '配置已删除' }
  }
})
