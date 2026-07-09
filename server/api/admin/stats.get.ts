import { users, oauthClients, loginLogs } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq, gte, and } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = useDB(event)

  // 统计用户数量
  const userCount = await db.select({ count: users.id }).from(users)
  const totalUsers = userCount.length

  // 统计应用数量
  const clientCount = await db.select({ count: oauthClients.id }).from(oauthClients)
  const totalClients = clientCount.length

  // 统计今日登录量
  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)

  const todayLogCount = await db.select().from(loginLogs).where(
    gte(loginLogs.createdAt, todayStart.getTime())
  )

  const todaySuccessLogCount = await db.select().from(loginLogs).where(
    and(
      gte(loginLogs.createdAt, todayStart.getTime()),
      eq(loginLogs.success, 1)
    )
  )

  return {
    totalUsers,
    totalClients,
    todayLogins: todayLogCount.length,
    todaySuccessLogins: todaySuccessLogCount.length
  }
})