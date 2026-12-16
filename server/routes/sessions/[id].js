import { requireUser } from '../../auth.js'
import { getDb } from '../../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['DELETE', 'POST', 'PATCH'])) return

  try {
    assertSameOrigin(req)
    const user = await requireUser(req, res)
    const sessionId = req.query?.id
    if (typeof sessionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(sessionId)) {
      throw new ApiError(400, 'Session id is invalid.')
    }
    const sql = getDb()
    if (req.method === 'PATCH') {
      const body = await readJson(req)
      if (!['pause', 'resume'].includes(body.action)) throw new ApiError(400, 'Choose pause or resume.')
      if (body.action === 'pause') {
        const [paused] = await sql`
          UPDATE focus_sessions
          SET status = 'paused', paused_at = now(),
              paused_remaining_seconds = GREATEST(1, CEIL(EXTRACT(EPOCH FROM (ends_at - now())))::integer)
          WHERE id = ${sessionId}::uuid AND user_id = ${user.id}
            AND status = 'active' AND ends_at > now()
          RETURNING id, challenge_id AS "challengeId", started_at AS "startedAt", ends_at AS "endsAt",
            status, paused_seconds AS "pausedSeconds", paused_remaining_seconds AS "remainingSeconds",
            GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (ends_at - started_at)) - paused_seconds))::integer AS "focusedSeconds",
            GREATEST(1, FLOOR(EXTRACT(EPOCH FROM (ends_at - started_at)) - paused_seconds))::integer AS "durationSeconds"
        `
        if (!paused) throw new ApiError(409, 'This session can no longer be paused.')
        sendJson(res, 200, { session: paused })
        return
      }
      const [resumed] = await sql`
        UPDATE focus_sessions
        SET status = 'active',
            ends_at = now() + (paused_remaining_seconds * interval '1 second'),
            paused_seconds = paused_seconds + GREATEST(0, CEIL(EXTRACT(EPOCH FROM (now() - paused_at)))::integer),
            paused_at = NULL,
            paused_remaining_seconds = NULL
        WHERE id = ${sessionId}::uuid AND user_id = ${user.id}
          AND status = 'paused' AND paused_at IS NOT NULL
        RETURNING id, challenge_id AS "challengeId", started_at AS "startedAt", ends_at AS "endsAt",
          status, paused_seconds AS "pausedSeconds",
          GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (ends_at - started_at)) - paused_seconds))::integer AS "focusedSeconds",
            GREATEST(1, FLOOR(EXTRACT(EPOCH FROM (ends_at - started_at)) - paused_seconds))::integer AS "durationSeconds"
      `
      if (!resumed) throw new ApiError(409, 'This session is not paused.')
      sendJson(res, 200, { session: resumed })
      return
    }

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
        AND status IN ('active', 'paused')
      RETURNING id
    `
    if (!session) {
      const [current] = await sql`
        SELECT id FROM focus_sessions
        WHERE id = ${sessionId}::uuid AND user_id = ${user.id} AND status IN ('active', 'paused')
      `
      if (current) throw new ApiError(409, 'The session has ended. Its rewards are being saved.')
      throw new ApiError(404, 'Active session not found.')
    }
    sendJson(res, 200, { ok: true })
  } catch (error) {
    handleApiError(res, error)
  }
}
