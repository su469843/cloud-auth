import { loginLogs } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { clampLimit, clampPage, countSql } from '../../utils/query'
import { eq, desc, and, gte, lte } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { userId, clientId, loginType, success, startDate, endDate } = query

  const db = useDB(event)

  const limit = clampLimit(query.limit)
  const page = clampPage(query.page)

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

  // 日期参数校验：无效日期忽略该条件，避免 NaN 导致查询异常
  if (startDate) {
    const start = new Date(startDate as string).getTime()
    if (Number.isFinite(start)) {
      conditions.push(gte(loginLogs.createdAt, start))
    }
  }

  if (endDate) {
    const end = new Date(endDate as string).getTime()
    if (Number.isFinite(end)) {
      conditions.push(lte(loginLogs.createdAt, end))
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  // 并行查询列表与总数；列表仅选取前端需要的列，避免返回过长的 userAgent
  const [logList, totalResult] = await Promise.all([
    db.select({
      id: loginLogs.id,
      userId: loginLogs.userId,
      clientId: loginLogs.clientId,
      ip: loginLogs.ip,
      loginType: loginLogs.loginType,
      success: loginLogs.success,
      createdAt: loginLogs.createdAt
    }).from(loginLogs).where(whereClause)
      .orderBy(desc(loginLogs.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ count: countSql() }).from(loginLogs).where(whereClause)
  ])

  const total = totalResult[0]?.count ?? 0

  return {
    logs: logList.map(l => ({
      ...l,
      success: l.success === 1 ? '成功' : '失败',
      createdAt: new Date(l.createdAt!).toISOString()
    })),
    pagination: {
      page,
      limit,
      total
    }
  }
})
