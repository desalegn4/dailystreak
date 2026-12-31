import { requireUser } from '../auth.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../http.js'
import { listNotifications, readNotifications } from '../services/notifications.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET', 'POST'])) return
  try {
    const user = await requireUser(req, res)
    if (req.method === 'POST') {
      assertSameOrigin(req)
      const body = await readJson(req)
      if (body.action !== 'read') throw new ApiError(400, 'Unknown notification action.')
      await readNotifications(user.id, body.ids, body.all === true)
    }
    sendJson(res, 200, { notifications: await listNotifications(user.id) })
  } catch (error) {
    if (error.code === '42P01') {
      sendJson(res, 503, { error: 'Notification database migration is required.' })
      return
    }
    handleApiError(res, error)
  }
}
