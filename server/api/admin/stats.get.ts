import { users, oauthClients, loginLogs } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { countSql } from '../../utils/query'
import { eq, gte, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = useDB(event)

  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const todayTs = todayStart.getTime()

  // 四个统计查询并行执行，全部使用 COUNT(*) 聚合，避免加载完整行到内存
  const [userCountRows, clientCountRows, todayLogRows, todaySuccessLogRows] = await Promise.all([
    db.select({ count: countSql() }).from(users),
    db.select({ count: countSql() }).from(oauthClients),
    db.select({ count: countSql() }).from(loginLogs).where(gte(loginLogs.createdAt, todayTs)),
    db.select({ count: countSql() }).from(loginLogs).where(
      and(gte(loginLogs.createdAt, todayTs), eq(loginLogs.success, 1))
    )
  ])

  return {
    totalUsers: userCountRows[0]?.count ?? 0,
    totalClients: clientCountRows[0]?.count ?? 0,
    todayLogins: todayLogRows[0]?.count ?? 0,
    todaySuccessLogins: todaySuccessLogRows[0]?.count ?? 0
  }
})
