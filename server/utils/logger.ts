import type { H3Event } from 'h3'
import { loginLogs } from '../../drizzle/schema'
import { useDB } from './db'
import { generateId } from './crypto'

interface LogData {
  userId?: string
  clientId?: string
  loginType: 'password' | 'refresh' | 'oauth' | 'phone'
  success: boolean
}

// 获取客户端真实 IP：优先 Cloudflare 的 CF-Connecting-IP
const getClientIp = (event: H3Event): string => {
  const cfIp = getHeader(event, 'cf-connecting-ip')
  if (cfIp) return cfIp as string
  const xff = getHeader(event, 'x-forwarded-for')
  if (xff) return (xff as string).split(',')[0]?.trim() || 'unknown'
  const xRealIp = getHeader(event, 'x-real-ip')
  if (xRealIp) return xRealIp as string
  return 'unknown'
}

// 登录日志采用 fire-and-forget 模式：不阻塞主请求响应。
// 调用方无需 await；内部已 try/catch 并吞掉错误，避免未处理 rejection。
export const logLogin = (event: H3Event, data: LogData): void => {
  try {
    const db = useDB(event)
    const ip = getClientIp(event)
    const userAgent = getHeader(event, 'user-agent') || 'unknown'

    // 发后即忘：不 await，失败也不影响登录主流程
    db.insert(loginLogs).values({
      id: generateId(),
      userId: data.userId,
      clientId: data.clientId,
      ip,
      userAgent,
      loginType: data.loginType,
      success: data.success ? 1 : 0
    }).catch((error) => {
      console.error('Failed to log login:', error)
    })
  } catch (error) {
    // useDB 抛错时记录，不阻塞主流程
    console.error('Failed to log login:', error)
  }
}
