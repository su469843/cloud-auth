import { webhooks } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { desc } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const db = useDB(event)

  const list = await db.select().from(webhooks).orderBy(desc(webhooks.createdAt))

  return {
    webhooks: list.map(w => ({
      ...w,
      events: safeParseJson(w.events)
    }))
  }
})

function safeParseJson(val: string): string[] {
  try {
    return JSON.parse(val)
  } catch {
    return []
  }
}