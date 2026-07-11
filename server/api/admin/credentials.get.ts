import { providerCredentials } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = useDB(event)
  // 仅返回元信息，不 select encryptedCredential 字段，避免泄露加密密钥
  const credentials = await db.select({
    id: providerCredentials.id,
    providerName: providerCredentials.providerName,
    providerType: providerCredentials.providerType,
    enabled: providerCredentials.enabled,
    updatedAt: providerCredentials.updatedAt
  }).from(providerCredentials).orderBy(providerCredentials.providerType, providerCredentials.providerName)

  return { credentials }
})
