import { requireUser } from '../../server/auth.js'
import { getDb } from '../../server/db.js'
import { allowMethod, assertSameOrigin, handleApiError, sendJson, ApiError } from '../../server/http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['DELETE', 'POST'])) return

  try {
    assertSameOrigin(req)
    const user = await requireUser(req, res)
    const sessionId = req.query?.id
    if (typeof sessionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(sessionId)) {
      throw new ApiError(400, 'Session id is invalid.')
    }
    const sql = getDb()
    if (req.method === 'POST') {
      const [dismissed] = await sql`
        UPDATE focus_sessions
        SET celebration_dismissed_at = COALESCE(celebration_dismissed_at, now())
        WHERE id = ${sessionId}::uuid AND user_id = ${user.id} AND status = 'completed'
        RETURNING id
      `
      if (!dismissed) throw new ApiError(404, 'Completed session not found.')
      sendJson(res, 200, { ok: true })
      return
    }

    const [session] = await sql`
      UPDATE focus_sessions
      SET status = 'abandoned'
      WHERE id = ${sessionId}::uuid
        AND user_id = ${user.id}
        AND status = 'active'
        AND ends_at > now()
      RETURNING id
    `
    if (!session) {
      const [current] = await sql`
        SELECT id FROM focus_sessions
        WHERE id = ${sessionId}::uuid AND user_id = ${user.id} AND status = 'active'
      `
      if (current) throw new ApiError(409, 'The session has ended. Its rewards are being saved.')
      throw new ApiError(404, 'Active session not found.')
    }
    sendJson(res, 200, { ok: true })
  } catch (error) {
    handleApiError(res, error)
  }
}
