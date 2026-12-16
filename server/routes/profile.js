import { accountProfile, currentUser, requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { uploadProfileAvatar } from '../supabase.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../http.js'
import { validateProfile } from '../validation.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET', 'PATCH'])) return

  try {
    const user = await requireUser(req, res)
    const sql = getDb()

    if (req.method === 'GET') {
      const pageValue = Number.parseInt(req.query?.sessionsPage, 10)
      const sessionsPage = Number.isInteger(pageValue) && pageValue >= 0 ? Math.min(pageValue, 1000) : 0
      const offset = sessionsPage * 10
      const requestedTimeZone = typeof req.query?.timeZone === 'string' ? req.query.timeZone : 'UTC'
      let timeZone = 'UTC'
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: requestedTimeZone }).format(new Date())
        timeZone = requestedTimeZone
      } catch {
        // Ignore invalid browser time zones and use UTC as a safe fallback.
      }
      if (req.query?.calendarOnly === 'true') {
        const activity = await sql`
          SELECT
            (started_at AT TIME ZONE ${timeZone})::date::text AS activity_date,
            COUNT(*)::integer AS session_count
          FROM focus_sessions
          WHERE user_id = ${user.id}
            AND status = 'completed'
            AND started_at >= now() - interval '366 days'
          GROUP BY (started_at AT TIME ZONE ${timeZone})::date
          ORDER BY (started_at AT TIME ZONE ${timeZone})::date
        `
        sendJson(res, 200, {
          activity: activity.map((row) => ({ date: row.activity_date, sessionCount: Number(row.session_count || 0) })),
          activityDates: activity.map((row) => row.activity_date),
          stats: { activeDays: activity.length },
        })
        return
      }

      const [stats] = await sql`
        SELECT
          p.total_xp AS total_xp,
          p.streak AS current_streak,
          p.best_streak AS longest_streak,
          (SELECT COUNT(*)::integer FROM focus_sessions s WHERE s.user_id = ${user.id} AND s.status = 'completed') AS session_count,
          (SELECT COALESCE(SUM(EXTRACT(EPOCH FROM (s.ends_at - s.started_at))), 0)::bigint
             FROM focus_sessions s WHERE s.user_id = ${user.id} AND s.status = 'completed') AS total_seconds,
          (SELECT COUNT(*)::integer FROM user_challenges uc WHERE uc.user_id = ${user.id} AND uc.joined AND uc.completed) AS completed_challenges,
          (SELECT COUNT(*)::integer FROM user_challenges uc WHERE uc.user_id = ${user.id} AND uc.joined AND NOT uc.completed) AS active_challenges,
          (SELECT COUNT(*)::integer FROM challenges c WHERE c.created_by = ${user.id}) AS created_challenges
        FROM user_progress p
        WHERE p.user_id = ${user.id}
      `
      const activity = await sql`
        SELECT
          (started_at AT TIME ZONE ${timeZone})::date::text AS activity_date,
          COUNT(*)::integer AS session_count
        FROM focus_sessions
        WHERE user_id = ${user.id}
          AND status = 'completed'
          AND started_at >= now() - interval '366 days'
        GROUP BY (started_at AT TIME ZONE ${timeZone})::date
        ORDER BY (started_at AT TIME ZONE ${timeZone})::date
      `
      const challengeRows = await sql`
        SELECT
          c.id,
          c.title,
          c.category,
          uc.progress,
          c.duration_days,
          uc.completed,
          COUNT(s.id)::integer AS session_count,
          COALESCE(SUM(EXTRACT(EPOCH FROM (s.ends_at - s.started_at))), 0)::bigint AS total_seconds,
          COALESCE(SUM(s.xp_awarded), 0)::integer AS session_xp
        FROM user_challenges uc
        JOIN challenges c ON c.id = uc.challenge_id
        LEFT JOIN focus_sessions s
          ON s.user_id = uc.user_id
          AND s.challenge_id = c.id
          AND s.status = 'completed'
        WHERE uc.user_id = ${user.id} AND uc.joined
        GROUP BY c.id, c.title, c.category, uc.progress, c.duration_days, uc.completed, c.created_at
        ORDER BY uc.completed ASC, c.created_at DESC
      `
      const sessionRows = await sql`
        SELECT
          s.id,
          s.started_at AS "startedAt",
          s.ends_at AS "endsAt",
          s.completed_at AS "completedAt",
          s.xp_awarded AS "xpAwarded",
          c.title AS "challengeTitle"
        FROM focus_sessions s
        JOIN challenges c ON c.id = s.challenge_id
        WHERE s.user_id = ${user.id} AND s.status = 'completed'
        ORDER BY s.completed_at DESC NULLS LAST, s.started_at DESC
        LIMIT 11 OFFSET ${offset}
      `
      const totalSeconds = Number(stats?.total_seconds || 0)
      const sessionCount = Number(stats?.session_count || 0)
      const sessions = sessionRows.slice(0, 10)
      sendJson(res, 200, {
        profile: accountProfile(user),
        stats: {
          totalXp: Number(stats?.total_xp || 0),
          currentStreak: Number(stats?.current_streak || 0),
          longestStreak: Number(stats?.longest_streak || 0),
          activeDays: activity.length,
          sessionCount,
          totalSeconds,
          averageSeconds: sessionCount ? Math.round(totalSeconds / sessionCount) : 0,
          completedChallenges: Number(stats?.completed_challenges || 0),
          activeChallenges: Number(stats?.active_challenges || 0),
          createdChallenges: Number(stats?.created_challenges || 0),
        },
        activityDates: activity.map((row) => row.activity_date),
        activity: activity.map((row) => ({ date: row.activity_date, sessionCount: Number(row.session_count || 0) })),
        challenges: challengeRows.map((challenge) => ({
          id: challenge.id,
          title: challenge.title,
          category: challenge.category,
          progress: Number(challenge.progress),
          durationDays: Number(challenge.duration_days),
          completed: Boolean(challenge.completed),
          sessionCount: Number(challenge.session_count),
          totalSeconds: Number(challenge.total_seconds),
          sessionXp: Number(challenge.session_xp),
        })),
        sessions,
        sessionsPage,
        hasMoreSessions: sessionRows.length > 10,
      })
      return
    }

    assertSameOrigin(req)
    const body = await readJson(req, 3 * 1024 * 1024)
    const { name, username } = validateProfile(body)
    const bio = typeof body.bio === 'string' ? body.bio.trim() : ''
    const visibility = body.visibility === 'public' ? 'public' : body.visibility === 'private' ? 'private' : null
    if (bio.length > 160) throw new ApiError(400, 'Your bio must be 160 characters or fewer.')
    if (!visibility) throw new ApiError(400, 'Choose whether your profile is private or public.')

    let avatarUrl
    if (typeof body.avatarData === 'string' && body.avatarData) {
      avatarUrl = await uploadProfileAvatar({ userId: user.id, data: body.avatarData })
    }

    const [updated] = await sql`
      UPDATE app_users
      SET name = ${name},
          username = ${username},
          profile_bio = ${bio},
          profile_visibility = ${visibility},
          avatar_url = COALESCE(${avatarUrl || null}, avatar_url)
      WHERE id = ${user.id}
      RETURNING id
    `
    if (!updated) {
      sendJson(res, 404, { error: 'Account not found.' })
      return
    }

    const freshUser = await currentUser(req, res)
    sendJson(res, 200, { user: accountProfile(freshUser) })
  } catch (error) {
    if (error.code === '23505') {
      sendJson(res, 409, { error: 'That username is already in use.' })
      return
    }
    if (error.code === '42703') {
      sendJson(res, 503, { error: 'Profile updates are being prepared. Apply db/migrations/007_profiles_and_lifetime_progress.sql in Neon, then try again.' })
      return
    }
    handleApiError(res, error)
  }
}
