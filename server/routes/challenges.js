import { randomUUID } from 'node:crypto'
import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson } from '../http.js'
import { validateChallenge } from '../validation.js'

export default async function handler(req, res) {
  try {
    const user = await requireUser(req, res)
    const sql = getDb()

    if (req.method === 'GET') {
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
          COALESCE(c.created_by = ${user.id}, false) AS "createdByMe",
          CASE WHEN c.created_by IS NULL THEN 'public' ELSE 'private' END AS visibility,
          COALESCE(uc.progress, 0) AS progress,
          COALESCE(uc.joined, false) AS joined,
          COALESCE(uc.completed, false) AS completed,
          uc.last_checkin_on::text AS checked_in_on
        FROM challenges c
        LEFT JOIN user_challenges uc
          ON uc.challenge_id = c.id
          AND uc.user_id = ${user.id}
        WHERE c.created_by IS NULL OR c.created_by = ${user.id}
        ORDER BY c.created_at DESC
      `
      sendJson(res, 200, {
        challenges: challenges.map((challenge) => ({
          ...challenge,
          duration: String(challenge.duration),
          progress: Number(challenge.progress),
          reward: Number(challenge.reward),
          joined: Boolean(challenge.joined),
          completed: Boolean(challenge.completed),
          createdByMe: Boolean(challenge.createdByMe),
          visibility: challenge.visibility,
          checkedInOn: challenge.checked_in_on || null,
        })),
      })
      return
    }

    if (req.method === 'POST') {
      assertSameOrigin(req)
      const { title, detail, category, durationDays } = validateChallenge(await readJson(req))
      const id = randomUUID()
      const [challenge] = await sql`
        WITH created AS (
          INSERT INTO challenges (id, created_by, title, category, detail, duration_days, reward_xp)
          VALUES (${id}, ${user.id}, ${title}, ${category}, ${detail}, ${durationDays}, ${durationDays * 20})
          RETURNING id, title, category, detail, duration_days, reward_xp, color, icon
        ),
        joined AS (
          INSERT INTO user_challenges (user_id, challenge_id)
          SELECT ${user.id}, id FROM created
          RETURNING challenge_id
        )
        SELECT c.*, true AS joined, 0 AS progress, false AS completed
        FROM created c
        JOIN joined j ON j.challenge_id = c.id
      `

      sendJson(res, 201, {
        challenge: {
          ...challenge,
          duration: `${challenge.duration_days} days`,
          reward: Number(challenge.reward_xp),
          progress: 0,
          joined: true,
          completed: false,
          createdByMe: true,
          visibility: 'private',
        },
      })
      return
    }

    res.setHeader('Allow', 'GET, POST')
    sendJson(res, 405, { error: 'Method not allowed.' })
  } catch (error) {
    handleApiError(res, error)
  }
}
