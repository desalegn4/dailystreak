import { requireUser } from '../../server/auth.js'
import { getDb } from '../../server/db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../../server/http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return

  try {
    assertSameOrigin(req)
    const user = await requireUser(req, res)
    const body = await readJson(req)
    const challengeId = typeof body.challengeId === 'string' ? body.challengeId : ''
    if (!challengeId || challengeId.length > 64) throw new ApiError(400, 'Challenge id is invalid.')

    const sql = getDb()
    const [joined] = await sql`
      INSERT INTO user_challenges (user_id, challenge_id)
      SELECT ${user.id}, c.id
      FROM challenges c
      WHERE c.id = ${challengeId}
        AND (c.created_by IS NULL OR c.created_by = ${user.id})
      ON CONFLICT (user_id, challenge_id) DO UPDATE
        SET joined = true
      RETURNING challenge_id
    `
    if (!joined) throw new ApiError(404, 'Challenge not found.')
    sendJson(res, 200, { joined: true, challengeId })
  } catch (error) {
    handleApiError(res, error)
  }
}
