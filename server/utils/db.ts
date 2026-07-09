import { drizzle } from 'drizzle-orm/d1'
import type { H3Event } from 'h3'
import * as schema from '../../drizzle/schema'

export const useDB = (event: H3Event) => {
  const { sso_db } = event.context.cloudflare?.env || {}
  if (!sso_db) {
    throw createError({
      statusCode: 500,
      message: '数据库未配置'
    })
  }
  return drizzle(sso_db, { schema })
}