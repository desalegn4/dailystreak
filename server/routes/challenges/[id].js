import { requireUser } from '../../auth.js'
import { getDb } from '../../db.js'
import { allowMethod, assertSameOrigin, handleApiError, sendJson, ApiError } from '../../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['DELETE'])) return

  try {
    assertSameOrigin(req)
    const user = await requireUser(req, res)
    const challengeId = req.query?.id
    if (typeof challengeId !== 'string' || !challengeId.trim() || challengeId.length > 128) {
      throw new ApiError(400, 'Challenge id is invalid.')
    }

    const sql = getDb()
    const [activeSession] = await sql`
      SELECT id FROM focus_sessions
      WHERE challenge_id = ${challengeId}
        AND user_id = ${user.id}
        AND status = 'active'
      LIMIT 1
    `
    if (activeSession) throw new ApiError(409, 'End your active focus session before deleting this challenge.')

    const [deleted] = await sql`
      DELETE FROM challenges
      WHERE id = ${challengeId} AND created_by = ${user.id}
      RETURNING id
    `
    if (!deleted) throw new ApiError(404, 'Challenge not found or you do not have permission to delete it.')

    sendJson(res, 200, { ok: true, id: deleted.id })
  } catch (error) {
    handleApiError(res, error)
  }
}
