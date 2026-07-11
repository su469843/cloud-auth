import { webhooks, webhookLogs } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const { id } = query

  if (!id) {
    throw createError({ statusCode: 400, message: '缺少 Webhook ID' })
  }

  const db = useDB(event)

  const existing = await db.select().from(webhooks).where(eq(webhooks.id, id as string)).limit(1)
  if (existing.length === 0) {
    throw createError({ statusCode: 404, message: 'Webhook 不存在' })
  }

  // 清理关联的发送日志
  await db.delete(webhookLogs).where(eq(webhookLogs.webhookId, id as string))

  // 删除 Webhook
  await db.delete(webhooks).where(eq(webhooks.id, id as string))

  return {
    success: true,
    message: 'Webhook 删除成功'
  }
})