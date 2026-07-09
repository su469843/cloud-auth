import { users } from '../../../drizzle/schema'
import { useDB } from '../../utils/db'
import { verifyToken } from '../../utils/jwt'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const accessToken = getCookie(event, 'access_token')

  if (!accessToken) {
    return {
      authenticated: false,
      user: null
    }
  }

  const payload = await verifyToken(event, accessToken)

  if (!payload) {
    return {
      authenticated: false,
      user: null
    }
  }

  const db = useDB(event)
  const user = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1)

  if (user.length === 0 || user[0].status === 0) {
    return {
      authenticated: false,
      user: null
    }
  }

  return {
    authenticated: true,
    user: {
      id: user[0].id,
      username: user[0].username,
      email: user[0].email,
      nickname: user[0].nickname,
      role: user[0].role
    }
  }
})