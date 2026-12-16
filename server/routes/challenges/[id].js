import { requireUser } from '../../auth.js'
import { getDb } from '../../db.js'
import { allowMethod, assertSameOrigin, handleApiError, sendJson, ApiError } from '../../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET', 'DELETE'])) return

  try {
    assertSameOrigin(req)
    const user = await requireUser(req, res)
    const challengeId = req.query?.id
    if (typeof challengeId !== 'string' || !challengeId.trim() || challengeId.length > 128) {
      throw new ApiError(400, 'Challenge id is invalid.')
    }

    const challengeId = req.query?.id
    if (typeof challengeId !== 'string' || !challengeId.trim() || challengeId.length > 128) {
      throw new ApiError(400, 'Challenge id is invalid.')
    }

    const sql = getDb()

    if (req.method === 'GET') {
      const [challenge] = await sql\`
        SELECT c.id, c.title, c.duration_days AS "durationDays",
          COALESCE(uc.progress, 0) AS progress,
          COALESCE(uc.completed, false) AS completed
        FROM challenges c
        JOIN user_challenges uc ON uc.challenge_id = c.id
          AND uc.user_id = \${user.id} AND uc.joined
        WHERE c.id = \${challengeId}
          AND (c.created_by IS NULL OR c.created_by = \${user.id})
        LIMIT 1
      \`
      if (!challenge) throw new ApiError(404, 'Challenge not found.')

      const checkins = await sql\`
        SELECT checkin_date::text AS date
        FROM challenge_checkins
        WHERE user_id = \${user.id} AND challenge_id = \${challengeId}
        ORDER BY checkin_date DESC
      \`
      const sessions = await sql\`
        SELECT id, started_at AS "startedAt", ends_at AS "endsAt",
          completed_at AS "completedAt", xp_awarded AS "xpAwarded"
        FROM focus_sessions
        WHERE user_id = \${user.id} AND challenge_id = \${challengeId}
          AND status = 'completed'
        ORDER BY completed_at DESC
        LIMIT 50
      \`
      const [totals] = await sql\`
        SELECT COUNT(*)::integer AS "sessionCount",
          COALESCE(SUM(EXTRACT(EPOCH FROM (ends_at - started_at))), 0)::bigint AS "totalSeconds",
          COALESCE(SUM(xp_awarded), 0)::integer AS "totalXp"
        FROM focus_sessions
        WHERE user_id = \${user.id} AND challenge_id = \${challengeId}
          AND status = 'completed'
      \`

      sendJson(res, 200, {
        challenge,
        checkinDates: checkins.map((row) => row.date),
        sessions: sessions.map((session) => ({
          ...session,
          xpAwarded: Number(session.xpAwarded || 0),
        })),
        stats: {
          sessionCount: Number(totals.sessionCount || 0),
          totalSeconds: Number(totals.totalSeconds || 0),
          totalXp: Number(totals.totalXp || 0),
          activeDays: checkins.length,
        },
      })
      return
    }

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
