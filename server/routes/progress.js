import { accountProfile, requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, handleApiError, sendJson } from '../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return

  try {
    const user = await requireUser(req, res)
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
        uc.last_checkin_on::text AS checked_in_on,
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
      WHERE c.created_by = ${user.id}
      ORDER BY c.created_at DESC
    `

    const activity = await sql`
      SELECT activity_date::text AS activity_date
      FROM (
        SELECT checkin_date AS activity_date
        FROM daily_checkins
        WHERE user_id = ${user.id} AND checkin_date >= current_date - 6
        UNION
        SELECT activity_date
        FROM login_activity
        WHERE user_id = ${user.id} AND activity_date >= current_date - 6
      ) recorded_days
      ORDER BY activity_date
    `

    sendJson(res, 200, {
      profile: accountProfile(user),
      activityDays: activity.map((row) => row.activity_date),
      challenges: challenges.map((challenge) => ({
        ...challenge,
        duration: String(challenge.duration),
        progress: Number(challenge.progress),
        reward: Number(challenge.reward),
        joined: Boolean(challenge.joined),
        completed: Boolean(challenge.completed),
        checkedInOn: challenge.checked_in_on || null,
        proofNote: challenge.proof_note || '',
      })),
    })
  } catch (error) {
    handleApiError(res, error)
  }
}
