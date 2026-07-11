import { events } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { clampLimit, clampPage, countSql } from '../../utils/query'
import { desc } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const db = useDB(event)

  const limit = clampLimit(query.limit)
  const page = clampPage(query.page)

  const [eventList, totalResult] = await Promise.all([
    db.select().from(events)
      .orderBy(desc(events.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ count: countSql() }).from(events)
  ])

  const total = totalResult[0]?.count ?? 0

  return {
    events: eventList.map(e => ({
      ...e,
      payload: safeParseJson(e.payload)
    })),
    pagination: {
      page,
      limit,
      total
    }
  }
})

function safeParseJson(val: string | null): unknown {
  if (!val) return null
  try {
    return JSON.parse(val)
  } catch {
    return null
  }
}