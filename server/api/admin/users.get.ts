import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq, desc, like, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { page = 1, limit = 20, search, status, role } = query

  const db = useDB(event)

  // 构建查询条件
  const conditions = []

  if (search) {
    conditions.push(like(users.username, `%${search}%`))
  }

  if (status !== undefined && status !== '') {
    conditions.push(eq(users.status, Number(status)))
  }

  if (role) {
    conditions.push(eq(users.role, role as string))
  }

  // 查询用户列表
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  const userList = await db.select({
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
    .limit(Number(limit))
    .offset((Number(page) - 1) * Number(limit))

  // 查询总数
  const totalResult = await db.select({ count: users.id }).from(users).where(whereClause)
  const total = totalResult.length

  return {
    users: userList.map(u => ({
      ...u,
      status: u.status === 1 ? '启用' : '禁用',
      createdAt: new Date(u.createdAt!).toISOString(),
      updatedAt: new Date(u.updatedAt!).toISOString()
    })),
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total
    }
  }
})