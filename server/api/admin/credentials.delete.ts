import { providerCredentials } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { id } = query

  if (!id) {
    throw createError({ statusCode: 400, message: '缺少参数: id' })
  }

  const db = useDB(event)
  await db.delete(providerCredentials).where(eq(providerCredentials.id, String(id)))

  return { success: true, message: '凭据已删除' }
})
