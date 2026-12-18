import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, handleApiError, sendJson } from '../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return

  try {
    const user = await requireUser(req, res)
    const sql = getDb()
    const requestedRange = String(req.query?.range || 'weekly')
    const range = ['weekly', 'monthly', 'all'].includes(requestedRange) ? requestedRange : 'weekly'
    const rows = await sql`
      WITH period_xp AS (
        SELECT user_id, SUM(xp_awarded)::integer AS xp
        FROM focus_sessions
        WHERE status = 'completed'
          AND (
            (${range} = 'weekly' AND completed_at >= date_trunc('week', now()))
            OR (${range} = 'monthly' AND completed_at >= date_trunc('month', now()))
          )
        GROUP BY user_id
      ),
      base AS (
        SELECT u.id, u.name, '@' || u.username AS handle, u.avatar_url,
          p.streak, p.total_xp,
          CASE WHEN ${range} = 'all' THEN p.total_xp ELSE COALESCE(px.xp, 0) END AS xp,
          u.id = ${user.id}::uuid AS you
        FROM app_users u
        JOIN user_progress p ON p.user_id = u.id
        LEFT JOIN period_xp px ON px.user_id = u.id
      ),
      ranked AS (
        SELECT *,
          DENSE_RANK() OVER (ORDER BY xp DESC) AS rank_num,
          ROW_NUMBER() OVER (ORDER BY xp DESC, total_xp DESC, name ASC, id ASC) AS row_num,
          COUNT(*) OVER (PARTITION BY xp) AS tie_count,
          LAG(xp) OVER (ORDER BY xp DESC, total_xp DESC, name ASC, id ASC) AS previous_xp
        FROM base
      )
      SELECT name, handle, avatar_url AS "avatarUrl", xp, streak, you,
        rank_num AS rank, tie_count AS "tieCount",
        CASE WHEN you THEN GREATEST(0, COALESCE(previous_xp, xp) - xp) ELSE 0 END AS "xpToNext"
      FROM ranked
      WHERE row_num <= 50 OR you
      ORDER BY rank_num, total_xp DESC, name ASC, handle ASC
    `

    sendJson(res, 200, {
      range,
      periodStart: range === 'weekly' ? 'Monday' : range === 'monthly' ? 'First day of the month' : null,
      leaderboard: rows.map((row) => ({
        ...row,
        rank: Number(row.rank),
        tieCount: Number(row.tieCount),
        xp: Number(row.xp),
        xpToNext: Number(row.xpToNext),
        streak: Number(row.streak),
        avatar: row.name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
        avatarUrl: row.avatarUrl || '',
        you: Boolean(row.you),
      })),
    })
  } catch (error) {
    handleApiError(res, error)
  }
}
