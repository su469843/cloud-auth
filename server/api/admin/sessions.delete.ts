import { deleteSession } from '../../utils/session'

export default defineEventHandler(async (event) => {
  // 优先从 query 读取，其次从 body 读取
  let sessionId = getQuery(event).sessionId as string

  if (!sessionId) {
    try {
      const body = await readBody(event)
      sessionId = body?.sessionId
    } catch {
      // 无 body 时忽略
    }
  }

  if (!sessionId) {
    throw createError({
      statusCode: 400,
      message: '缺少 sessionId 参数'
    })
  }

  await deleteSession(event, sessionId)

  return {
    success: true,
    message: '会话已强制下线'
  }
})
