import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { clampLimit, clampPage, escapeLike, countSql } from '../../utils/query'
import { eq, desc, like, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { search, status, role } = query

  const db = useDB(event)

  const limit = clampLimit(query.limit)
  const page = clampPage(query.page)

  // 构建查询条件
  const conditions = []

  if (search) {
    conditions.push(like(users.username, `%${escapeLike(String(search))}%`))
  }

  if (status !== undefined && status !== '') {
    conditions.push(eq(users.status, Number(status)))
  }

  if (role) {
    conditions.push(eq(users.role, role as string))
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  // 并行查询列表与总数，COUNT(*) 聚合避免全表加载
  const [userList, totalResult] = await Promise.all([
    db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      nickname: users.nickname,
      status: users.status,
      role: users.role,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt
    }).from(users).where(whereClause)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ count: countSql() }).from(users).where(whereClause)
  ])

  const total = totalResult[0]?.count ?? 0

  return {
    users: userList.map(u => ({
      ...u,
      status: u.status === 1 ? '启用' : '禁用',
      createdAt: new Date(u.createdAt!).toISOString(),
      updatedAt: new Date(u.updatedAt!).toISOString()
    })),
    pagination: {
      page,
      limit,
      total
    }
  }
})
