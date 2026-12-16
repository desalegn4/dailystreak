import { accountProfile, requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, handleApiError, sendJson } from '../http.js'

function requestParams(req) {
  return new URL(req.url || '/', 'https://dailystreak.local').searchParams
}

function resolveTimeZone(value) {
  if (!value) return 'UTC'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(new Date())
    return value
  } catch {
    return 'UTC'
  }
}

async function runSection(name, query) {
  try {
    return { value: await query(), error: null }
  } catch (error) {
    console.error(`Profile ${name} query failed:`, error)
    return { value: null, error: 'This part of your profile could not be loaded. Please try again.' }
  }
}

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return
  try {
    const user = await requireUser(req, res)
    const sql = getDb()
    const params = requestParams(req)
    const section = params.get('section') || 'progress'
    const timeZone = resolveTimeZone(params.get('timeZone'))

    if (section === 'calendar') {
      const result = await runSection('calendar', () => sql`
        SELECT (started_at AT TIME ZONE ${timeZone})::date::text AS activity_date,
               COUNT(*)::integer AS session_count
        FROM focus_sessions
        WHERE user_id = ${user.id}
          AND status = 'completed'
          AND started_at >= now() - interval '366 days'
        GROUP BY (started_at AT TIME ZONE ${timeZone})::date
        ORDER BY (started_at AT TIME ZONE ${timeZone})::date
      `)
      if (result.error) {
        sendJson(res, 503, { error: result.error })
        return
      }
      const activity = result.value.map((row) => ({
        date: row.activity_date,
        sessionCount: Number(row.session_count || 0),
      }))
      sendJson(res, 200, {
        activity,
        activityDates: activity.map((row) => row.date),
        stats: { activeDays: activity.length },
      })
      return
    }

    if (section !== 'progress') {
      sendJson(res, 400, { error: 'Unknown profile data section.' })
      return
    }

    const pageValue = Number.parseInt(params.get('sessionsPage') || '0', 10)
    const sessionsPage = Number.isInteger(pageValue) && pageValue >= 0 ? Math.min(pageValue, 1000) : 0
    const offset = sessionsPage * 10
    const [statsResult, challengeResult, sessionsResult] = await Promise.all([
      runSection('lifetime stats', () => sql`
        SELECT p.total_xp AS total_xp, p.streak AS current_streak, p.best_streak AS longest_streak,
          (SELECT COUNT(*)::integer FROM focus_sessions s WHERE s.user_id = ${user.id} AND s.status = 'completed') AS session_count,
          (SELECT COALESCE(SUM(EXTRACT(EPOCH FROM (s.ends_at - s.started_at))), 0)::bigint
             FROM focus_sessions s WHERE s.user_id = ${user.id} AND s.status = 'completed') AS total_seconds,
          (SELECT COUNT(*)::integer FROM user_challenges uc WHERE uc.user_id = ${user.id} AND uc.joined AND uc.completed) AS completed_challenges,
          (SELECT COUNT(*)::integer FROM user_challenges uc WHERE uc.user_id = ${user.id} AND uc.joined AND NOT uc.completed) AS active_challenges,
          (SELECT COUNT(*)::integer FROM challenges c WHERE c.created_by = ${user.id}) AS created_challenges
        FROM user_progress p WHERE p.user_id = ${user.id}
      `),
      runSection('challenge progress', () => sql`
        SELECT c.id, c.title, c.category, uc.progress, c.duration_days, uc.completed,
          COUNT(s.id)::integer AS session_count,
          COALESCE(SUM(EXTRACT(EPOCH FROM (s.ends_at - s.started_at))), 0)::bigint AS total_seconds,
          COALESCE(SUM(s.xp_awarded), 0)::integer AS session_xp
        FROM user_challenges uc JOIN challenges c ON c.id = uc.challenge_id
        LEFT JOIN focus_sessions s ON s.user_id = uc.user_id AND s.challenge_id = c.id AND s.status = 'completed'
        WHERE uc.user_id = ${user.id} AND uc.joined
        GROUP BY c.id, c.title, c.category, uc.progress, c.duration_days, uc.completed, c.created_at
        ORDER BY uc.completed ASC, c.created_at DESC
      `),
      runSection('session history', () => sql`
        SELECT s.id, s.started_at AS "startedAt", s.ends_at AS "endsAt",
          s.completed_at AS "completedAt", s.xp_awarded AS "xpAwarded", c.title AS "challengeTitle"
        FROM focus_sessions s JOIN challenges c ON c.id = s.challenge_id
        WHERE s.user_id = ${user.id} AND s.status = 'completed'
        ORDER BY s.completed_at DESC NULLS LAST, s.started_at DESC
        LIMIT 11 OFFSET ${offset}
      `),
    ])

    const stats = statsResult.value?.[0]
    const challengeRows = challengeResult.value || []
    const sessionRows = sessionsResult.value || []
    const totalSeconds = Number(stats?.total_seconds || 0)
    const sessionCount = Number(stats?.session_count || 0)
    const errors = [statsResult.error, challengeResult.error, sessionsResult.error].filter(Boolean)
    sendJson(res, 200, {
      profile: accountProfile(user),
      stats: {
        totalXp: Number(stats?.total_xp ?? user.xp ?? 0),
        currentStreak: Number(stats?.current_streak ?? user.streak ?? 0),
        longestStreak: Number(stats?.longest_streak ?? user.best_streak ?? 0),
        activeDays: 0,
        sessionCount,
        totalSeconds,
        averageSeconds: sessionCount ? Math.round(totalSeconds / sessionCount) : 0,
        completedChallenges: Number(stats?.completed_challenges || 0),
        activeChallenges: Number(stats?.active_challenges || 0),
        createdChallenges: Number(stats?.created_challenges || 0),
      },
      challenges: challengeRows.map((challenge) => ({
        id: challenge.id, title: challenge.title, category: challenge.category,
        progress: Number(challenge.progress), durationDays: Number(challenge.duration_days),
        completed: Boolean(challenge.completed), sessionCount: Number(challenge.session_count),
        totalSeconds: Number(challenge.total_seconds), sessionXp: Number(challenge.session_xp),
      })),
      sessions: sessionRows.slice(0, 10),
      sessionsPage,
      hasMoreSessions: sessionRows.length > 10,
      sectionErrors: errors,
    })
  } catch (error) {
    handleApiError(res, error)
  }
}
