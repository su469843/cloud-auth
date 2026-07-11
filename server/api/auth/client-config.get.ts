import { oauthClients } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

// 默认验证方式配置（无 client_id 或 client 不存在时返回）
const DEFAULT_CONFIG = {
  enablePassword: 1,
  enableEmail: 1,
  enablePhone: 0,
  enableGithub: 0,
  enableGoogle: 0,
  enableApple: 0,
  enableCloudflare: 0,
  enableVercel: 0
}

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { client_id } = query

  // 无 client_id 时返回默认配置
  if (!client_id) {
    return DEFAULT_CONFIG
  }

  const db = useDB(event)
  // 仅返回验证方式开关，不返回敏感信息
  const client = await db.select({
    enablePassword: oauthClients.enablePassword,
    enableEmail: oauthClients.enableEmail,
    enablePhone: oauthClients.enablePhone,
    enableGithub: oauthClients.enableGithub,
    enableGoogle: oauthClients.enableGoogle,
    enableApple: oauthClients.enableApple,
    enableCloudflare: oauthClients.enableCloudflare,
    enableVercel: oauthClients.enableVercel
  }).from(oauthClients).where(eq(oauthClients.clientId, String(client_id))).limit(1)

  // client 不存在时返回默认配置
  if (client.length === 0) {
    return DEFAULT_CONFIG
  }

  return client[0]
})
