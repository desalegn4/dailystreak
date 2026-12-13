import { accountProfile, requireUser } from '../server/auth.js'
import { getDb } from '../server/db.js'
import { allowMethod, handleApiError, sendJson } from '../server/http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return

  try {
    const user = await requireUser(req)
    const sql = getDb()
    const challenges = await sql`
      SELECT
        c.id,
        c.title,
        c.category,
        c.detail,
        c.duration_days || ' days' AS duration,
        c.reward_xp AS reward,
        c.color,
        c.icon,
        COALESCE(uc.progress, 0) AS progress,
        COALESCE(uc.joined, false) AS joined,
        COALESCE(uc.completed, false) AS completed,
        (uc.last_checkin_on = current_date) AS checked_in_today,
        (
          SELECT cc.note
          FROM challenge_checkins cc
          WHERE cc.user_id = ${user.id}
            AND cc.challenge_id = c.id
          ORDER BY cc.checkin_date DESC
          LIMIT 1
        ) AS proof_note
      FROM challenges c
      LEFT JOIN user_challenges uc
        ON uc.challenge_id = c.id
        AND uc.user_id = ${user.id}
      WHERE c.created_by IS NULL OR c.created_by = ${user.id}
      ORDER BY c.created_by NULLS FIRST, c.created_at DESC
    `

    sendJson(res, 200, {
      profile: accountProfile(user),
      challenges: challenges.map((challenge) => ({
        ...challenge,
        duration: String(challenge.duration),
        progress: Number(challenge.progress),
        reward: Number(challenge.reward),
        joined: Boolean(challenge.joined),
        completed: Boolean(challenge.completed),
        checkedInOn: challenge.checked_in_today ? new Date().toISOString().slice(0, 10) : null,
        proofNote: challenge.proof_note || '',
      })),
    })
  } catch (error) {
    handleApiError(res, error)
  }
}
