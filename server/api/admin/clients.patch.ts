import { oauthClients } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

// 字段最大长度限制（与 clients.post.ts 保持一致）
const MAX_NAME_LENGTH = 64
const MAX_DESCRIPTION_LENGTH = 256
const MAX_URL_LENGTH = 2048
const MAX_SCOPE_LENGTH = 256

// URL 格式校验：仅允许 http/https 协议（与 clients.post.ts 保持一致）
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
  const body = await readBody(event)
  const { id, name, description, redirectUri, homepage, scope, enabled, appType, redirectUris } = body

  if (!id) {
    throw createError({
      statusCode: 400,
      message: '缺少应用ID'
    })
  }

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
  if (redirectUri) {
    // redirectUri 格式校验：仅允许 http/https 协议
    if (!isValidHttpUrl(redirectUri)) {
      throw createError({
        statusCode: 400,
        message: '回调地址格式无效，必须为 http:// 或 https:// 开头'
      })
    }
  }
  if (homepage && !isValidHttpUrl(homepage)) {
    throw createError({ statusCode: 400, message: '首页地址格式无效' })
  }

  // 应用类型校验
  const validAppTypes = ['web', 'spa', 'mobile']
  if (appType && !validAppTypes.includes(appType)) {
    throw createError({ statusCode: 400, message: '无效的应用类型，可选值: web / spa / mobile' })
  }

  // 多回调地址校验
  if (redirectUris) {
    if (!Array.isArray(redirectUris)) {
      throw createError({ statusCode: 400, message: 'redirectUris 必须是数组' })
    }
    const uris = redirectUris.filter((u: any) => typeof u === 'string' && u.trim().length > 0)
    for (const u of uris) {
      if (!isValidHttpUrl(u)) {
        throw createError({
          statusCode: 400,
          message: `回调地址格式无效: ${u}，必须为 http:// 或 https:// 开头`
        })
      }
    }
  }

  const db = useDB(event)

  // 检查应用是否存在
  const existingClient = await db.select().from(oauthClients).where(eq(oauthClients.id, id)).limit(1)

  if (existingClient.length === 0) {
    throw createError({
      statusCode: 404,
      message: '应用不存在'
    })
  }

  // 更新应用信息
  const updateData: Record<string, any> = {
    updatedAt: Date.now()
  }

  if (name) {
    updateData.name = name
  }

  if (description) {
    updateData.description = description
  }

  if (redirectUri) {
    updateData.redirectUri = redirectUri
  }

  if (homepage) {
    updateData.homepage = homepage
  }

  if (scope) {
    updateData.scope = scope
  }

  if (appType) {
    updateData.appType = appType
  }

  if (redirectUris) {
    const uris = redirectUris.filter((u: any) => typeof u === 'string' && u.trim().length > 0)
    updateData.redirectUris = JSON.stringify(uris)
  }

  if (enabled) {
    updateData.enabled = enabled === '启用' ? 1 : 0
  }

  // 验证方式配置字段（仅更新 body 中显式提供的字段）
  const verificationFields = ['enablePassword', 'enableEmail', 'enablePhone', 'enableGithub', 'enableGoogle', 'enableApple', 'enableCloudflare', 'enableVercel']
  for (const field of verificationFields) {
    if (body[field] !== undefined) {
      updateData[field] = body[field] ? 1 : 0
    }
  }

  await db.update(oauthClients).set(updateData).where(eq(oauthClients.id, id))

  return {
    success: true,
    message: '应用更新成功'
  }
})