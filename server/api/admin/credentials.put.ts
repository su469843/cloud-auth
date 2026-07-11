import { providerCredentials } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateId } from '../../utils/crypto'
import { encryptObject } from '../../utils/encryption'
import { eq } from 'drizzle-orm'

const VALID_TYPES = new Set(['email', 'sms'])

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { id, providerName, providerType, credential } = body

  if (!id || !providerName || !providerType || !credential) {
    throw createError({ statusCode: 400, message: '缺少必需参数: id, providerName, providerType, credential' })
  }
  if (!VALID_TYPES.has(providerType)) {
    throw createError({ statusCode: 400, message: 'providerType 必须为 email 或 sms' })
  }

  const db = useDB(event)
  // 使用 AES-GCM 加密凭据后存储，明文仅在请求作用域内存在
  const encrypted = await encryptObject(event, credential)

  // 检查是否已存在（upsert 语义：存在则更新，否则新建）
  const existing = await db.select().from(providerCredentials).where(eq(providerCredentials.id, id)).limit(1)

  if (existing.length > 0) {
    // 更新
    await db.update(providerCredentials).set({
      providerName,
      providerType,
      encryptedCredential: encrypted,
      updatedAt: Date.now()
    }).where(eq(providerCredentials.id, id))
  } else {
    // 新建
    await db.insert(providerCredentials).values({
      id,
      providerName,
      providerType,
      encryptedCredential: encrypted
    })
  }

  return { success: true, message: '凭据保存成功' }
})
