import { oauthClients } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { clampLimit, clampPage, escapeLike, countSql } from '../../utils/query'
import { eq, desc, like, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { search, enabled } = query

  const db = useDB(event)

  const limit = clampLimit(query.limit)
  const page = clampPage(query.page)

  // 构建查询条件
  const conditions = []

  if (search) {
    // 转义 LIKE 通配符，避免用户输入干扰模式匹配
    conditions.push(like(oauthClients.name, `%${escapeLike(String(search))}%`))
  }

  if (enabled !== undefined && enabled !== '') {
    conditions.push(eq(oauthClients.enabled, Number(enabled)))
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  // 并行查询列表与总数，COUNT(*) 聚合避免全表加载
  const [clientList, totalResult] = await Promise.all([
    db.select({
      id: oauthClients.id,
      clientId: oauthClients.clientId,
      name: oauthClients.name,
      description: oauthClients.description,
      redirectUri: oauthClients.redirectUri,
      redirectUris: oauthClients.redirectUris,
      appType: oauthClients.appType,
      homepage: oauthClients.homepage,
      scope: oauthClients.scope,
      enabled: oauthClients.enabled,
      logoUrl: oauthClients.logoUrl,
      visibility: oauthClients.visibility,
      loginUrl: oauthClients.loginUrl,
      logoutCallbackUrl: oauthClients.logoutCallbackUrl,
      authMethodConfig: oauthClients.authMethodConfig,
      createdAt: oauthClients.createdAt,
      updatedAt: oauthClients.updatedAt
    }).from(oauthClients).where(whereClause)
      .orderBy(desc(oauthClients.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ count: countSql() }).from(oauthClients).where(whereClause)
  ])

  const total = totalResult[0]?.count ?? 0

  return {
    clients: clientList.map(c => ({
      ...c,
      enabled: c.enabled === 1 ? '启用' : '禁用',
      createdAt: new Date(c.createdAt!).toISOString(),
      updatedAt: new Date(c.updatedAt!).toISOString()
    })),
    pagination: {
      page,
      limit,
      total
    }
  }
})
