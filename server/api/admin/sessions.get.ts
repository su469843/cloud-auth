import { getSessions } from '../../utils/session'

export default defineEventHandler(async (event) => {
  const sessions = await getSessions(event)
  return { sessions }
})
