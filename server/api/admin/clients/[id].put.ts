import { oauthClients } from '../../../../drizzle/schema'
import { useDB } from '../../../utils/db'
import { generateId, hashSecret } from '../../../utils/crypto'
import { eq } from 'drizzle-orm'

// 字段最大长度限制
const MAX_NAME_LENGTH = 64
const MAX_DESCRIPTION_LENGTH = 256
const MAX_URL_LENGTH = 2048
const MAX_SCOPE_LENGTH = 256

const isValidHttpUrl = (url: string): boolean => {
  if (typeof url !== 'string' || url.length === 0 || url.length > MAX_URL_LENGTH) return false
  try {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false
    if (!u.hostname) return false
    return true
  } catch {
    return false
  }
}

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, message: '缺少应用ID' })
  }

  const body = await readBody(event)
  const {
    name, description, redirectUri, redirectUris, appType,
    homepage, scope, enabled,
    logoUrl, visibility, loginUrl, logoutCallbackUrl, authMethodConfig
  } = body

  // 字段长度校验
  if (name && (typeof name !== 'string' || name.length > MAX_NAME_LENGTH)) {
    throw createError({ statusCode: 400, message: '应用名称长度超出限制' })
  }
  if (description && (typeof description !== 'string' || description.length > MAX_DESCRIPTION_LENGTH)) {
    throw createError({ statusCode: 400, message: '描述长度超出限制' })
  }
  if (scope && (typeof scope !== 'string' || scope.length > MAX_SCOPE_LENGTH)) {
    throw createError({ statusCode: 400, message: '权限范围长度超出限制' })
  }

  // URL 格式校验
  if (redirectUri && !isValidHttpUrl(redirectUri)) {
    throw createError({ statusCode: 400, message: '回调地址格式无效，必须为 http:// 或 https:// 开头' })
  }
  if (homepage && !isValidHttpUrl(homepage)) {
    throw createError({ statusCode: 400, message: '首页地址格式无效' })
  }
  if (loginUrl && !isValidHttpUrl(loginUrl)) {
    throw createError({ statusCode: 400, message: '发起登录 URL 格式无效' })
  }
  if (logoutCallbackUrl && !isValidHttpUrl(logoutCallbackUrl)) {
    throw createError({ statusCode: 400, message: '登出回调 URL 格式无效' })
  }

  // 应用类型枚举校验
  const validAppTypes = ['web', 'spa', 'mobile']
  if (appType && !validAppTypes.includes(appType)) {
    throw createError({ statusCode: 400, message: '无效的应用类型，可选值: web / spa / mobile' })
  }

  // visibility 枚举值校验
  const validVisibilities = ['all', 'web', 'mobile']
  if (visibility && !validVisibilities.includes(visibility)) {
    throw createError({ statusCode: 400, message: '无效的可见范围，可选值: all / web / mobile' })
  }

  // 多回调地址校验
  if (redirectUris) {
    if (!Array.isArray(redirectUris)) {
      throw createError({ statusCode: 400, message: 'redirectUris 必须是数组' })
    }
    const uris = redirectUris.filter((u: any) => typeof u === 'string' && u.trim().length > 0)
    for (const u of uris) {
      if (!isValidHttpUrl(u)) {
        throw createError({ statusCode: 400, message: `回调地址格式无效: ${u}，必须为 http:// 或 https:// 开头` })
      }
    }
  }

  // authMethodConfig JSON 格式校验
  if (authMethodConfig !== undefined && authMethodConfig !== null) {
    if (typeof authMethodConfig === 'string') {
      try { JSON.parse(authMethodConfig) } catch {
        throw createError({ statusCode: 400, message: '认证方式配置 JSON 格式无效' })
      }
    }
  }

  const db = useDB(event)

  // 检查应用是否存在
  const existing = await db.select().from(oauthClients).where(eq(oauthClients.id, id)).limit(1)
  if (existing.length === 0) {
    throw createError({ statusCode: 404, message: '应用不存在' })
  }

  // 构建更新数据
  const updateData: Record<string, any> = {
    updatedAt: Date.now()
  }

  if (name !== undefined) updateData.name = name
  if (description !== undefined) updateData.description = description
  if (redirectUri !== undefined) updateData.redirectUri = redirectUri
  if (homepage !== undefined) updateData.homepage = homepage
  if (scope !== undefined) updateData.scope = scope
  if (appType !== undefined) updateData.appType = appType
  if (enabled !== undefined) updateData.enabled = enabled === '启用' ? 1 : (enabled ? 1 : 0)
  if (logoUrl !== undefined) updateData.logoUrl = logoUrl
  if (visibility !== undefined) updateData.visibility = visibility
  if (loginUrl !== undefined) updateData.loginUrl = loginUrl
  if (logoutCallbackUrl !== undefined) updateData.logoutCallbackUrl = logoutCallbackUrl

  if (redirectUris !== undefined) {
    const uris = redirectUris.filter((u: any) => typeof u === 'string' && u.trim().length > 0)
    updateData.redirectUris = JSON.stringify(uris)
  }

  if (authMethodConfig !== undefined) {
    updateData.authMethodConfig = typeof authMethodConfig === 'string'
      ? authMethodConfig
      : (authMethodConfig ? JSON.stringify(authMethodConfig) : null)
  }

  // 验证方式配置字段
  const verificationFields = ['enablePassword', 'enableEmail', 'enablePhone', 'enableGithub', 'enableGoogle', 'enableApple', 'enableCloudflare', 'enableVercel']
  for (const field of verificationFields) {
    if (body[field] !== undefined) {
      updateData[field] = body[field] ? 1 : 0
    }
  }

  // 重置 Secret
  let newPlainSecret: string | undefined
  if (body.regenerateSecret) {
    const plainSecret = generateId()
    newPlainSecret = plainSecret
    updateData.clientSecret = await hashSecret(plainSecret)
  }

  await db.update(oauthClients).set(updateData).where(eq(oauthClients.id, id))

  return {
    success: true,
    message: '应用更新成功',
    ...(newPlainSecret ? { clientSecret: newPlainSecret } : {})
  }
})