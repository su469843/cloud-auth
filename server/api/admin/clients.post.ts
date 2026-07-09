import { oauthClients } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { generateId, hashPassword } from '../../utils/crypto'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { name, description, redirectUri, homepage, scope, enabled } = body

  if (!name || !redirectUri) {
    throw createError({
      statusCode: 400,
      message: '应用名称和回调地址不能为空'
    })
  }

  const db = useDB(event)

  // 生成 client_id 和 client_secret
  const clientId = generateId()
  const plainSecret = generateId()
  const clientSecret = await hashPassword(plainSecret)

  const clientRecordId = generateId()

  await db.insert(oauthClients).values({
    id: clientRecordId,
    clientId,
    clientSecret,
    name,
    description: description || null,
    redirectUri,
    homepage: homepage || null,
    scope: scope || 'basic',
    enabled: enabled === '启用' ? 1 : 0
  })

  return {
    success: true,
    message: '应用创建成功',
    client: {
      id: clientRecordId,
      clientId,
      clientSecret: plainSecret,
      name,
      description,
      redirectUri,
      homepage,
      scope,
      enabled
    }
  }
})