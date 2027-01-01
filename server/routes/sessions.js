import { randomUUID } from 'node:crypto'
import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../http.js'

async function completeSession(sql, sessionId, userId) {
  const [row] = await sql`
    SELECT complete_focus_session(${sessionId}::uuid, ${userId}::uuid) AS result
  `
  return row.result
}

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET', 'POST'])) return

  try {
    const user = await requireUser(req, res)
    const sql = getDb()

    if (req.method === 'GET') {
      const [session] = await sql`
        SELECT s.id, s.challenge_id AS "challengeId", c.title AS "challengeTitle",
          s.started_at AS "startedAt", s.ends_at AS "endsAt", s.status,
          s.paused_seconds AS "pausedSeconds", s.paused_remaining_seconds AS "remainingSeconds",
          GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (s.ends_at - s.started_at)) - s.paused_seconds))::integer AS "focusedSeconds",
          GREATEST(1, FLOOR(EXTRACT(EPOCH FROM (s.ends_at - s.started_at)) - s.paused_seconds))::integer AS "durationSeconds"
        FROM focus_sessions s
        JOIN challenges c ON c.id = s.challenge_id
        WHERE s.user_id = ${user.id} AND s.status IN ('active', 'paused')
        LIMIT 1
      `
      if (!session) {
        const [completed] = await sql`
          SELECT s.id, s.challenge_id AS "challengeId", c.title AS "challengeTitle",
            s.started_at AS "startedAt", s.ends_at AS "endsAt", s.status,
            s.paused_seconds AS "pausedSeconds",
            GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (s.ends_at - s.started_at)) - s.paused_seconds))::integer AS "focusedSeconds",
            s.completion_result AS completion
          FROM focus_sessions s
          JOIN challenges c ON c.id = s.challenge_id
          WHERE s.user_id = ${user.id}
            AND s.status = 'completed'
            AND s.photo_path IS NULL
            AND s.celebration_dismissed_at IS NULL
          ORDER BY s.completed_at DESC
          LIMIT 1
        `
        if (!completed) {
          sendJson(res, 200, { session: null })
          return
        }
        sendJson(res, 200, { session: { ...completed, ...completed.completion } })
        return
      }

      if (session.status === 'active' && new Date(session.endsAt).getTime() <= Date.now()) {
        const completion = await completeSession(sql, session.id, user.id)
        sendJson(res, 200, { session: { ...session, status: 'completed', ...completion } })
        return
      }

      sendJson(res, 200, { session })
      return
    }

    assertSameOrigin(req)
    const body = await readJson(req)
    const challengeId = typeof body.challengeId === 'string' ? body.challengeId : ''
    const durationMinutes = Number(body.durationMinutes ?? 60)
    if (!challengeId || challengeId.length > 64) throw new ApiError(400, 'Challenge id is invalid.')
    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 720) {
      throw new ApiError(400, 'Choose a session length between 5 minutes and 12 hours.')
    }

    const [session] = await sql`
      INSERT INTO focus_sessions (id, user_id, challenge_id, ends_at)
      SELECT ${randomUUID()}, ${user.id}, c.id, now() + (${durationMinutes} * interval '1 minute')
      FROM challenges c
      JOIN user_challenges uc ON uc.challenge_id = c.id AND uc.user_id = ${user.id} AND uc.joined
      WHERE c.id = ${challengeId}
        AND (c.created_by IS NULL OR c.created_by = ${user.id})
        AND NOT uc.completed
      RETURNING id, challenge_id AS "challengeId", started_at AS "startedAt", ends_at AS "endsAt", status
    `
    if (!session) throw new ApiError(400, 'Join an active challenge before starting a session.')
    const [challenge] = await sql`SELECT title FROM challenges WHERE id = ${challengeId}`
    sendJson(res, 201, { session: { ...session, challengeTitle: challenge.title } })
  } catch (error) {
    if (error.code === '23505') {
      sendJson(res, 409, { error: 'You already have a session in progress.' })
      return
    }
    if (error.code === 'P0002' || error.code === '55000') {
      sendJson(res, 409, { error: 'This session is not ready to complete yet.' })
      return
    }
    handleApiError(res, error)
  }
}
