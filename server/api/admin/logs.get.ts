import { loginLogs } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq, desc, like, and, gte, lte } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { page = 1, limit = 20, userId, clientId, loginType, success, startDate, endDate } = query

  const db = useDB(event)

  // 构建查询条件
  const conditions = []

  if (userId) {
    conditions.push(eq(loginLogs.userId, userId as string))
  }

  if (clientId) {
    conditions.push(eq(loginLogs.clientId, clientId as string))
  }

  if (loginType) {
    conditions.push(eq(loginLogs.loginType, loginType as string))
  }

  if (success !== undefined && success !== '') {
    conditions.push(eq(loginLogs.success, Number(success)))
  }

  if (startDate) {
    conditions.push(gte(loginLogs.createdAt, new Date(startDate as string).getTime()))
  }

  if (endDate) {
    conditions.push(lte(loginLogs.createdAt, new Date(endDate as string).getTime()))
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  // 查询日志列表
  const logList = await db.select().from(loginLogs).where(whereClause)
    .orderBy(desc(loginLogs.createdAt))
    .limit(Number(limit))
    .offset((Number(page) - 1) * Number(limit))

  // 查询总数
  const totalResult = await db.select({ count: loginLogs.id }).from(loginLogs).where(whereClause)
  const total = totalResult.length

  return {
    logs: logList.map(l => ({
      ...l,
      success: l.success === 1 ? '成功' : '失败',
      createdAt: new Date(l.createdAt!).toISOString()
    })),
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total
    }
  }
})