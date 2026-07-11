import { oauthClients } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateId, hashSecret } from '../../utils/crypto'
import { eq } from 'drizzle-orm'

// 字段最大长度限制：防止超长字段占用存储/带宽
const MAX_NAME_LENGTH = 64
const MAX_DESCRIPTION_LENGTH = 256
const MAX_URL_LENGTH = 2048
const MAX_SCOPE_LENGTH = 256

// URL 格式校验：仅允许 http/https 协议 + 有效 hostname，防止 javascript:/data: 等危险协议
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
  try {
  const body = await readBody(event)
  const { name, description, homepage, scope, appType, redirectUris, logoUrl, visibility, loginUrl, logoutCallbackUrl, authMethodConfig } = body

  // 创建时仅强制要求 name，回调地址等后续在详情页配置
  if (!name) {
    throw createError({
      statusCode: 400,
      message: '应用名称不能为空'
    })
  }

  // 字段长度校验：防止超大字段撑爆存储
  if (typeof name !== 'string' || name.length > MAX_NAME_LENGTH) {
    throw createError({ statusCode: 400, message: '应用名称长度超出限制' })
  }
  if (description && (typeof description !== 'string' || description.length > MAX_DESCRIPTION_LENGTH)) {
    throw createError({ statusCode: 400, message: '描述长度超出限制' })
  }
  if (scope && (typeof scope !== 'string' || scope.length > MAX_SCOPE_LENGTH)) {
    throw createError({ statusCode: 400, message: '权限范围长度超出限制' })
  }

  // 应用类型校验：单点应用 / 网页应用 / 移动端应用
  const validAppTypes = ['web', 'spa', 'mobile']
  const effectiveAppType = appType && validAppTypes.includes(appType) ? appType : 'web'

  // 多回调地址校验（可选，创建时可留空，后续在详情页配置）
  let effectiveRedirectUris: string[] = []
  let redirectUri = ''
  if (redirectUris && Array.isArray(redirectUris) && redirectUris.length > 0) {
    const uris = redirectUris.filter((u: any) => typeof u === 'string' && u.trim().length > 0)
    if (uris.length > 0) {
      for (const u of uris) {
        if (!isValidHttpUrl(u)) {
          throw createError({
            statusCode: 400,
            message: `回调地址格式无效: ${u}，必须为 http:// 或 https:// 开头`
          })
        }
      }
      effectiveRedirectUris = uris
      redirectUri = uris[0]
    }
  }

  // homepage 格式校验（如果提供）
  if (homepage && !isValidHttpUrl(homepage)) {
    throw createError({
      statusCode: 400,
      message: '首页地址格式无效'
    })
  }
  // visibility 枚举值校验
  const validVisibilities = ['all', 'web', 'mobile']
  const effectiveVisibility = visibility && validVisibilities.includes(visibility) ? visibility : 'all'
  // loginUrl 格式校验（如果提供）
  if (loginUrl && !isValidHttpUrl(loginUrl)) {
    throw createError({ statusCode: 400, message: '发起登录 URL 格式无效' })
  }
  // logoutCallbackUrl 格式校验（如果提供）
  if (logoutCallbackUrl && !isValidHttpUrl(logoutCallbackUrl)) {
    throw createError({ statusCode: 400, message: '登出回调 URL 格式无效' })
  }
  // authMethodConfig JSON 格式校验（如果提供）
  if (authMethodConfig) {
    if (typeof authMethodConfig === 'string') {
      try { JSON.parse(authMethodConfig) } catch {
        throw createError({ statusCode: 400, message: '认证方式配置 JSON 格式无效' })
      }
    } else if (typeof authMethodConfig === 'object') {
      // 已经是对象，序列化为 JSON 字符串
    } else {
      throw createError({ statusCode: 400, message: '认证方式配置格式无效' })
    }
  }

  const db = useDB(event)

  // 生成 APP ID 和 APP Secret
  const clientId = generateId()
  const plainSecret = generateId()
  const clientSecret = await hashSecret(plainSecret)

  const clientRecordId = generateId()

  // 验证方式配置（默认值：密码+邮件开启，其他关闭）
  const enablePassword = body.enablePassword !== undefined ? (body.enablePassword ? 1 : 0) : 1
  const enableEmail = body.enableEmail !== undefined ? (body.enableEmail ? 1 : 0) : 1
  const enablePhone = body.enablePhone !== undefined ? (body.enablePhone ? 1 : 0) : 0
  const enableGithub = body.enableGithub !== undefined ? (body.enableGithub ? 1 : 0) : 0
  const enableGoogle = body.enableGoogle !== undefined ? (body.enableGoogle ? 1 : 0) : 0
  const enableApple = body.enableApple !== undefined ? (body.enableApple ? 1 : 0) : 0
  const enableCloudflare = body.enableCloudflare !== undefined ? (body.enableCloudflare ? 1 : 0) : 0
  const enableVercel = body.enableVercel !== undefined ? (body.enableVercel ? 1 : 0) : 0

  await db.insert(oauthClients).values({
    id: clientRecordId,
    clientId,
    clientSecret,
    name,
    description: description || null,
    redirectUri,
    redirectUris: effectiveRedirectUris.length > 0 ? JSON.stringify(effectiveRedirectUris) : null,
    appType: effectiveAppType,
    homepage: homepage || null,
    scope: scope || 'basic',
    enabled: 1,
    // 验证方式配置
    enablePassword,
    enableEmail,
    enablePhone,
    enableGithub,
    enableGoogle,
    enableApple,
    enableCloudflare,
    enableVercel,
    // 新增字段
    logoUrl: logoUrl || null,
    visibility: effectiveVisibility,
    loginUrl: loginUrl || null,
    logoutCallbackUrl: logoutCallbackUrl || null,
    authMethodConfig: authMethodConfig
      ? (typeof authMethodConfig === 'string' ? authMethodConfig : JSON.stringify(authMethodConfig))
      : null
  })

  return {
    success: true,
    message: '应用创建成功',
    redirectUrl: `/admin/clients/${clientRecordId}`,
    client: {
      id: clientRecordId,
      clientId,
      clientSecret: plainSecret,
      name,
      description,
      redirectUri,
      redirectUris: effectiveRedirectUris,
      appType: effectiveAppType,
      homepage,
      scope,
      enabled: 1,
      // 验证方式配置
      enablePassword,
      enableEmail,
      enablePhone,
      enableGithub,
      enableGoogle,
      enableApple,
      enableCloudflare,
      enableVercel,
      // 新增字段
      logoUrl: logoUrl || null,
      visibility: effectiveVisibility,
      loginUrl: loginUrl || null,
      logoutCallbackUrl: logoutCallbackUrl || null,
      authMethodConfig: authMethodConfig || null
    }
  }
  } catch (error: any) {
    console.error('clients.post error:', error?.message || error, error?.cause || '')
    throw createError({
      statusCode: 500,
      message: error?.statusCode ? error.message : '服务器内部错误'
    })
  }
})