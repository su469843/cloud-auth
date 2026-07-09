import type { H3Event } from 'h3'
import { loginLogs } from '../../drizzle/schema'
import { useDB } from './db'
import { generateId } from './crypto'

interface LogData {
  userId?: string
  clientId?: string
  loginType: 'password' | 'refresh' | 'oauth'
  success: boolean
}

export const logLogin = async (event: H3Event, data: LogData): Promise<void> => {
  try {
    const db = useDB(event)
    const ip = getHeader(event, 'x-forwarded-for') || getHeader(event, 'x-real-ip') || 'unknown'
    const userAgent = getHeader(event, 'user-agent') || 'unknown'

    await db.insert(loginLogs).values({
      id: generateId(),
      userId: data.userId,
      clientId: data.clientId,
      ip,
      userAgent,
      loginType: data.loginType,
      success: data.success ? 1 : 0
    })
  } catch (error) {
    console.error('Failed to log login:', error)
  }
}