import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, handleApiError, sendJson } from '../http.js'

const definitions = [
  { key: 'first-spark', title: 'First Step', icon: '✦', note: 'Complete your first focus session', tone: 'gold' },
  { key: 'week-warrior', title: 'Consistent', icon: '🔥', note: 'Reach a 7-day streak', tone: 'orange' },
  { key: 'focus-keeper', title: 'Focus Keeper', icon: '☀', note: 'Complete 5 focus sessions', tone: 'coral' },
  { key: 'bookworm', title: 'Bookworm', icon: '▤', note: 'Complete reading sessions on 10 days', tone: 'purple' },
  { key: 'good-company', title: 'Good Company', icon: '♧', note: 'Join the conversation with a post, like, or comment', tone: 'lime' },
  { key: 'thirty-day-legend', title: 'Dedicated', icon: '◈', note: 'Reach a 30-day streak', tone: 'purple' },
  { key: 'perfect-month', title: 'Perfect month', icon: '✧', note: 'Check in every day of a completed calendar month', tone: 'gold' },
  { key: 'trailblazer', title: 'First Victory', icon: '➶', note: 'Complete your first challenge', tone: 'orange' },
  { key: 'century', title: 'Century', icon: '◉', note: 'Study for 100 total hours', tone: 'gold' },
  { key: 'xp-hunter', title: 'XP Hunter', icon: '⚡', note: 'Earn 1,000 total XP', tone: 'lime' },
]

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return

  try {
    const user = await requireUser(req, res)
    const sql = getDb()

    await sql`
      WITH eligible(achievement_key) AS (
        SELECT 'first-spark'
        WHERE EXISTS (
          SELECT 1 FROM focus_sessions
          WHERE user_id = ${user.id}::uuid AND status = 'completed'
        )

        UNION ALL
        SELECT 'week-warrior'
        WHERE EXISTS (SELECT 1 FROM user_progress WHERE user_id = ${user.id}::uuid AND best_streak >= 7)

        UNION ALL
        SELECT 'focus-keeper'
        WHERE (SELECT COUNT(*) FROM focus_sessions WHERE user_id = ${user.id}::uuid AND status = 'completed') >= 5

        UNION ALL
        SELECT 'bookworm'
        WHERE (
          SELECT COUNT(DISTINCT s.completed_at::date)
          FROM focus_sessions s
          JOIN challenges c ON c.id = s.challenge_id
          WHERE s.user_id = ${user.id}::uuid AND s.status = 'completed' AND c.category = 'Reading'
        ) >= 10

        UNION ALL
        SELECT 'good-company'
        WHERE EXISTS (SELECT 1 FROM community_posts WHERE user_id = ${user.id}::uuid)
          OR EXISTS (SELECT 1 FROM post_likes WHERE user_id = ${user.id}::uuid)
          OR EXISTS (SELECT 1 FROM post_comments WHERE user_id = ${user.id}::uuid)

        UNION ALL
        SELECT 'thirty-day-legend'
        WHERE EXISTS (SELECT 1 FROM user_progress WHERE user_id = ${user.id}::uuid AND best_streak >= 30)

        UNION ALL
        SELECT 'perfect-month'
        WHERE EXISTS (
          SELECT 1
          FROM daily_checkins
          WHERE user_id = ${user.id}::uuid
            AND checkin_date < date_trunc('month', current_date)::date
          GROUP BY date_trunc('month', checkin_date)
          HAVING COUNT(DISTINCT checkin_date) =
            EXTRACT(day FROM (date_trunc('month', checkin_date) + interval '1 month - 1 day'))::integer
        )

        UNION ALL
        SELECT 'trailblazer'
        WHERE EXISTS (
          SELECT 1 FROM user_challenges
          WHERE user_id = ${user.id}::uuid AND completed = true
        )

        UNION ALL
        SELECT 'century'
        WHERE (
          SELECT COALESCE(SUM((EXTRACT(EPOCH FROM (ends_at - started_at)) - paused_seconds)), 0)
          FROM focus_sessions
          WHERE user_id = ${user.id}::uuid AND status = 'completed'
        ) >= 360000

        UNION ALL
        SELECT 'xp-hunter'
        WHERE EXISTS (
          SELECT 1 FROM user_progress
          WHERE user_id = ${user.id}::uuid AND total_xp >= 1000
        )
      )
      INSERT INTO achievement_awards (user_id, achievement_key)
      SELECT ${user.id}::uuid, achievement_key FROM eligible
      ON CONFLICT (user_id, achievement_key) DO NOTHING
    `

    const awards = await sql`
      SELECT achievement_key, awarded_at
      FROM achievement_awards
      WHERE user_id = ${user.id}::uuid
    `
    const awardMap = new Map(awards.map((award) => [award.achievement_key, award.awarded_at]))
    sendJson(res, 200, {
      achievements: definitions.map((definition) => ({
        ...definition,
        unlocked: awardMap.has(definition.key),
        awardedAt: awardMap.get(definition.key) || null,
      })),
    })
  } catch (error) {
    if (error.code === '42P01' || error.code === '23514') {
      sendJson(res, 503, { error: 'Achievements are being updated. Apply db/migrations/007_profiles_and_lifetime_progress.sql in Neon, then try again.' })
      return
    }
    handleApiError(res, error)
  }
}
