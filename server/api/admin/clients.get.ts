import { oauthClients } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq, desc, like, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { page = 1, limit = 20, search, enabled } = query

  const db = useDB(event)

  // 构建查询条件
  const conditions = []

  if (search) {
    conditions.push(like(oauthClients.name, `%${search}%`))
  }

  if (enabled !== undefined && enabled !== '') {
    conditions.push(eq(oauthClients.enabled, Number(enabled)))
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  // 查询应用列表
  const clientList = await db.select({
    id: oauthClients.id,
    clientId: oauthClients.clientId,
    name: oauthClients.name,
    description: oauthClients.description,
    redirectUri: oauthClients.redirectUri,
    homepage: oauthClients.homepage,
    scope: oauthClients.scope,
    enabled: oauthClients.enabled,
    createdAt: oauthClients.createdAt,
    updatedAt: oauthClients.updatedAt
  }).from(oauthClients).where(whereClause)
    .orderBy(desc(oauthClients.createdAt))
    .limit(Number(limit))
    .offset((Number(page) - 1) * Number(limit))

  // 查询总数
  const totalResult = await db.select({ count: oauthClients.id }).from(oauthClients).where(whereClause)
  const total = totalResult.length

  return {
    clients: clientList.map(c => ({
      ...c,
      enabled: c.enabled === 1 ? '启用' : '禁用',
      createdAt: new Date(c.createdAt!).toISOString(),
      updatedAt: new Date(c.updatedAt!).toISOString()
    })),
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total
    }
  }
})