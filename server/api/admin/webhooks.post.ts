import { webhooks } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateId } from '../../utils/crypto'

const MAX_NAME_LENGTH = 64
const MAX_URL_LENGTH = 2048
const MAX_SECRET_LENGTH = 256

const SUPPORTED_EVENTS = ['user.register', 'user.login'] as const

const isValidHttpUrl = (url: string): boolean => {
  try {
    const u = new URL(url)
    return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname
  } catch {
    return false
  }
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { name, url, secret, events: eventsList, enabled } = body || {}

  if (!name || !url) {
    throw createError({ statusCode: 400, message: '名称和回调 URL 不能为空' })
  }

  if (typeof name !== 'string' || name.length > MAX_NAME_LENGTH) {
    throw createError({ statusCode: 400, message: '名称长度超出限制' })
  }

  if (typeof url !== 'string' || url.length > MAX_URL_LENGTH || !isValidHttpUrl(url)) {
    throw createError({ statusCode: 400, message: 'URL 格式无效，必须为 http:// 或 https:// 开头' })
  }

  if (secret && (typeof secret !== 'string' || secret.length > MAX_SECRET_LENGTH)) {
    throw createError({ statusCode: 400, message: '密钥长度超出限制' })
  }

  if (!Array.isArray(eventsList) || eventsList.length === 0) {
    throw createError({ statusCode: 400, message: '请至少选择一个订阅事件' })
  }

  // 校验事件类型是否合法
  for (const evt of eventsList) {
    if (!SUPPORTED_EVENTS.includes(evt)) {
      throw createError({ statusCode: 400, message: `不支持的事件类型: ${evt}` })
    }
  }

  const db = useDB(event)
  const id = generateId()
  const now = Date.now()

  await db.insert(webhooks).values({
    id,
    name,
    url,
    secret: secret || null,
    events: JSON.stringify(eventsList),
    enabled: enabled === '启用' || enabled === true ? 1 : 0,
    createdAt: now,
    updatedAt: now
  })

  return {
    success: true,
    message: 'Webhook 创建成功',
    webhook: {
      id,
      name,
      url,
      events: eventsList,
      enabled: enabled === '启用' || enabled === true ? 1 : 0
    }
  }
})