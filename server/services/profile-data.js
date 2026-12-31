import { accountProfile } from '../auth.js'
import { getDb } from '../db.js'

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

export async function getProfileData(req, user) {
    const sql = getDb()
    const params = requestParams(req)
    const section = params.get('section') || 'progress'
    const timeZone = resolveTimeZone(params.get('timeZone'))

    if (section === 'calendar') {
      const result = await runSection('calendar', () => sql`
        SELECT (completed_at AT TIME ZONE ${timeZone})::date::text AS activity_date,
               COUNT(*)::integer AS session_count
        FROM focus_sessions
        WHERE user_id = ${user.id}
          AND status = 'completed'
          AND completed_at >= now() - interval '366 days'
        GROUP BY 1
        ORDER BY 1
      `)
      if (result.error) {
        return { status: 503, body: { error: result.error } }
      }
      const activity = result.value.map((row) => ({
        date: row.activity_date,
        sessionCount: Number(row.session_count || 0),
      }))
      return { status: 200, body: {
        activity,
        activityDates: activity.map((row) => row.date),
        stats: { activeDays: activity.length },
      } }
    }

    if (section !== 'progress') {
      return { status: 400, body: { error: 'Unknown profile data section.' } }
    }

    const pageValue = Number.parseInt(params.get('sessionsPage') || '0', 10)
    const sessionsPage = Number.isInteger(pageValue) && pageValue >= 0 ? Math.min(pageValue, 1000) : 0
    const offset = sessionsPage * 10
    const [statsResult, challengeResult, sessionsResult] = await Promise.all([
      runSection('lifetime stats', () => sql`
        SELECT p.total_xp AS total_xp, CASE WHEN p.last_checkin_on >= current_date - 1 THEN p.streak ELSE 0 END AS current_streak, p.best_streak AS longest_streak,
          (SELECT COUNT(*)::integer FROM focus_sessions s WHERE s.user_id = ${user.id} AND s.status = 'completed') AS session_count,
          (SELECT COALESCE(SUM((EXTRACT(EPOCH FROM (s.ends_at - s.started_at)) - s.paused_seconds)), 0)::bigint
             FROM focus_sessions s WHERE s.user_id = ${user.id} AND s.status = 'completed') AS total_seconds,
          (SELECT COUNT(*)::integer FROM challenge_checkins cc WHERE cc.user_id = ${user.id}) AS completed_tasks,
          (SELECT COUNT(DISTINCT (s.completed_at AT TIME ZONE ${timeZone})::date)::integer FROM focus_sessions s WHERE s.user_id = ${user.id} AND s.status = 'completed') AS active_days
        FROM user_progress p WHERE p.user_id = ${user.id}
      `),
      runSection('challenge progress', () => sql`
        SELECT c.id, c.title, c.category, uc.progress, c.duration_days, uc.completed,
          COUNT(s.id)::integer AS session_count,
          COALESCE(SUM((EXTRACT(EPOCH FROM (s.ends_at - s.started_at)) - s.paused_seconds)), 0)::bigint AS total_seconds,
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
    return { status: 200, body: {
      profile: accountProfile(user),
      stats: {
        totalXp: Number(stats?.total_xp ?? user.xp ?? 0),
        currentStreak: Number(stats?.current_streak ?? user.streak ?? 0),
        longestStreak: Number(stats?.longest_streak ?? user.best_streak ?? 0),
        activeDays: Number(stats?.active_days || 0),
        sessionCount,
        totalSeconds,
        averageSeconds: sessionCount ? Math.round(totalSeconds / sessionCount) : 0,
        completedTasks: Number(stats?.completed_tasks || 0),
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
    } }
}
