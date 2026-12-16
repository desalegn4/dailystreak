import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, handleApiError, sendJson } from '../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return

  try {
    const user = await requireUser(req, res)
    const sql = getDb()
    const range = req.query?.range === 'weekly' ? 'weekly' : 'all'
    const rows = range === 'weekly'
      ? await sql`
          WITH weekly_xp AS (
            SELECT user_id, sum(xp_awarded)::integer AS xp
            FROM focus_sessions
            WHERE status = 'completed'
              AND completed_at >= date_trunc('week', now())
            GROUP BY user_id
          )
          SELECT name, handle, xp, streak, you
          FROM (
            SELECT u.name, '@' || u.username AS handle, COALESCE(w.xp, 0) AS xp,
              p.streak, u.id = ${user.id}::uuid AS you,
              row_number() OVER (ORDER BY COALESCE(w.xp, 0) DESC, p.total_xp DESC, u.name) AS rank_num
            FROM app_users u
            JOIN user_progress p ON p.user_id = u.id
            LEFT JOIN weekly_xp w ON w.user_id = u.id
            WHERE u.profile_visibility = 'public' OR u.id = ${user.id}::uuid
          ) ranked
          WHERE rank_num <= 50 OR you
          ORDER BY rank_num
        `
      : await sql`
          SELECT name, handle, xp, streak, you
          FROM (
            SELECT u.name, '@' || u.username AS handle, p.total_xp AS xp,
              p.streak, u.id = ${user.id}::uuid AS you,
              row_number() OVER (ORDER BY p.total_xp DESC, p.streak DESC, u.name) AS rank_num
            FROM app_users u
            JOIN user_progress p ON p.user_id = u.id
            WHERE u.profile_visibility = 'public' OR u.id = ${user.id}::uuid
          ) ranked
          WHERE rank_num <= 50 OR you
          ORDER BY rank_num
        `

    sendJson(res, 200, {
      leaderboard: rows.map((row) => ({
        ...row,
        xp: Number(row.xp),
        streak: Number(row.streak),
        avatar: row.name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
        you: Boolean(row.you),
      })),
    })
  } catch (error) {
    handleApiError(res, error)
  }
}
