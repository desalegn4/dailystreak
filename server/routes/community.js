import { randomUUID } from 'node:crypto'
import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { uploadSessionPhoto } from '../supabase.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET', 'POST'])) return

  try {
    const user = await requireUser(req, res)
    const sql = getDb()
    if (req.method === 'GET') {
      const memberHandle = typeof req.query?.member === 'string'
        ? req.query.member.trim().replace(/^@/, '').toLowerCase()
        : ''
      if (memberHandle) {
        const [member] = await sql`
          SELECT u.id, u.name, u.username, u.profile_bio, u.avatar_url,
            p.total_xp, p.streak, p.best_streak,
            (SELECT COUNT(*)::integer FROM focus_sessions s WHERE s.user_id = u.id AND s.status = 'completed') AS sessions,
            (SELECT COUNT(*)::integer FROM user_challenges uc WHERE uc.user_id = u.id AND uc.joined AND uc.completed) AS completed_challenges,
            (SELECT COUNT(*)::integer FROM achievement_awards aa WHERE aa.user_id = u.id) AS achievements
          FROM app_users u
          JOIN user_progress p ON p.user_id = u.id
          WHERE lower(replace(u.username, '@', '')) = ${memberHandle}
            AND (u.profile_visibility = 'public' OR u.id = ${user.id})
        `
        if (!member) throw new ApiError(404, 'That public profile is unavailable.')
        sendJson(res, 200, {
          member: {
            name: member.name,
            handle: member.username.startsWith('@') ? member.username : `@${member.username}`,
            bio: member.profile_bio || '',
            avatarUrl: member.avatar_url || '',
            xp: Number(member.total_xp || 0),
            streak: Number(member.streak || 0),
            bestStreak: Number(member.best_streak || 0),
            sessions: Number(member.sessions || 0),
            completedChallenges: Number(member.completed_challenges || 0),
            achievements: Number(member.achievements || 0),
          },
        })
        return
      }

      const pageValue = Number.parseInt(req.query?.page, 10)
      const page = Number.isInteger(pageValue) && pageValue >= 0 ? Math.min(pageValue, 1000) : 0
      const pageSize = 20
      let posts = []
      let focusing = []
      let activities = []
      try {
        posts = await sql`
          SELECT p.id, u.name, u.username AS handle, CASE WHEN p.challenge_id IS NULL OR c.created_by IS NULL THEN p.challenge_title ELSE '' END AS challenge,
            CASE WHEN p.session_id IS NOT NULL AND c.created_by IS NOT NULL THEN 'Shared a focus session highlight.' ELSE p.body END AS text, p.photo_url AS image, p.likes, p.created_at AS "createdAt",
            EXISTS(SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = ${user.id}) AS liked,
            COALESCE((
              SELECT jsonb_agg(jsonb_build_object('name', cu.name, 'body', c.body) ORDER BY c.created_at)
              FROM post_comments c JOIN app_users cu ON cu.id = c.user_id
              WHERE c.post_id = p.id
                AND (cu.profile_visibility = 'public' OR cu.id = ${user.id})
                AND NOT EXISTS (
                  SELECT 1 FROM user_blocks b
                  WHERE (b.blocker_id = ${user.id} AND b.blocked_id = c.user_id)
                     OR (b.blocker_id = c.user_id AND b.blocked_id = ${user.id})
                )
            ), '[]'::jsonb) AS comments
          FROM community_posts p JOIN app_users u ON u.id = p.user_id
          LEFT JOIN challenges c ON c.id = p.challenge_id
          WHERE (u.profile_visibility = 'public' OR p.user_id = ${user.id})
            AND NOT EXISTS (
              SELECT 1 FROM user_blocks b
              WHERE (b.blocker_id = ${user.id} AND b.blocked_id = p.user_id)
                 OR (b.blocker_id = p.user_id AND b.blocked_id = ${user.id})
            )
          ORDER BY p.created_at DESC
          LIMIT 50
        `
        focusing = await sql`
          SELECT u.name, u.username AS handle, 'Focus session in progress' AS challenge, s.ends_at AS "endsAt"
          FROM focus_sessions s
          JOIN app_users u ON u.id = s.user_id
          WHERE s.status = 'active' AND s.ends_at > now()
            AND (u.profile_visibility = 'public' OR u.id = ${user.id})
            AND NOT EXISTS (
              SELECT 1 FROM user_blocks b
              WHERE (b.blocker_id = ${user.id} AND b.blocked_id = s.user_id)
                 OR (b.blocker_id = s.user_id AND b.blocked_id = ${user.id})
            )
          ORDER BY s.started_at DESC
          LIMIT 20
        `
        activities = await sql`
          SELECT a.id, a.activity_type AS type, a.reference_id AS "referenceId", a.duration_minutes AS "durationMinutes",
            a.xp_awarded AS "xpAwarded", a.created_at AS "createdAt",
            u.name, u.username AS handle, u.avatar_url AS "avatarUrl",
            (SELECT COUNT(*)::integer FROM community_activity_kudos k WHERE k.activity_id = a.id) AS kudos,
            EXISTS(SELECT 1 FROM community_activity_kudos k WHERE k.activity_id = a.id AND k.user_id = ${user.id}) AS "kudosByMe"
          FROM community_activities a
          JOIN app_users u ON u.id = a.user_id
          WHERE (u.profile_visibility = 'public' OR a.user_id = ${user.id})
            AND NOT EXISTS (
              SELECT 1 FROM user_blocks b
              WHERE (b.blocker_id = ${user.id} AND b.blocked_id = a.user_id)
                 OR (b.blocker_id = a.user_id AND b.blocked_id = ${user.id})
            )
          ORDER BY a.created_at DESC, a.id DESC
          LIMIT ${pageSize + 1} OFFSET ${page * pageSize}
        `
      } catch (error) {
        if (error.code !== '42P01') throw error
        // If the activity migration is not installed yet, preserve the existing feed.
        // Keep block enforcement whenever migration 006 is present.
        try {
          posts = await sql`
            SELECT p.id, u.name, u.username AS handle,
              CASE WHEN p.challenge_id IS NULL OR c.created_by IS NULL THEN p.challenge_title ELSE '' END AS challenge,
              CASE WHEN p.session_id IS NOT NULL AND c.created_by IS NOT NULL THEN 'Shared a focus session highlight.' ELSE p.body END AS text,
              p.photo_url AS image, p.likes, p.created_at AS "createdAt",
              EXISTS(SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = ${user.id}) AS liked,
              COALESCE((
                SELECT jsonb_agg(jsonb_build_object('name', cu.name, 'body', cm.body) ORDER BY cm.created_at)
                FROM post_comments cm JOIN app_users cu ON cu.id = cm.user_id
                WHERE cm.post_id = p.id
                  AND (cu.profile_visibility = 'public' OR cu.id = ${user.id})
                  AND NOT EXISTS (
                    SELECT 1 FROM user_blocks b
                    WHERE (b.blocker_id = ${user.id} AND b.blocked_id = cm.user_id)
                       OR (b.blocker_id = cm.user_id AND b.blocked_id = ${user.id})
                  )
              ), '[]'::jsonb) AS comments
            FROM community_posts p
            JOIN app_users u ON u.id = p.user_id
            LEFT JOIN challenges c ON c.id = p.challenge_id
            WHERE (u.profile_visibility = 'public' OR p.user_id = ${user.id})
              AND NOT EXISTS (
                SELECT 1 FROM user_blocks b
                WHERE (b.blocker_id = ${user.id} AND b.blocked_id = p.user_id)
                   OR (b.blocker_id = p.user_id AND b.blocked_id = ${user.id})
              )
            ORDER BY p.created_at DESC
            LIMIT 50
          `
          focusing = await sql`
            SELECT u.name, u.username AS handle, 'Focus session in progress' AS challenge, s.ends_at AS "endsAt"
            FROM focus_sessions s JOIN app_users u ON u.id = s.user_id
            WHERE s.status = 'active' AND s.ends_at > now()
              AND (u.profile_visibility = 'public' OR u.id = ${user.id})
              AND NOT EXISTS (
                SELECT 1 FROM user_blocks b
                WHERE (b.blocker_id = ${user.id} AND b.blocked_id = s.user_id)
                   OR (b.blocker_id = s.user_id AND b.blocked_id = ${user.id})
              )
            ORDER BY s.started_at DESC
            LIMIT 20
          `
        } catch (safetyError) {
          if (safetyError.code !== '42P01') throw safetyError
          // Migration 006 is also pending; privacy filtering remains enforced.
          posts = await sql`
            SELECT p.id, u.name, u.username AS handle,
              CASE WHEN p.challenge_id IS NULL OR c.created_by IS NULL THEN p.challenge_title ELSE '' END AS challenge,
              CASE WHEN p.session_id IS NOT NULL AND c.created_by IS NOT NULL THEN 'Shared a focus session highlight.' ELSE p.body END AS text,
              p.photo_url AS image, p.likes, p.created_at AS "createdAt",
              EXISTS(SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = ${user.id}) AS liked,
              COALESCE((
                SELECT jsonb_agg(jsonb_build_object('name', cu.name, 'body', cm.body) ORDER BY cm.created_at)
                FROM post_comments cm JOIN app_users cu ON cu.id = cm.user_id
                WHERE cm.post_id = p.id AND (cu.profile_visibility = 'public' OR cu.id = ${user.id})
              ), '[]'::jsonb) AS comments
            FROM community_posts p
            JOIN app_users u ON u.id = p.user_id
            LEFT JOIN challenges c ON c.id = p.challenge_id
            WHERE u.profile_visibility = 'public' OR p.user_id = ${user.id}
            ORDER BY p.created_at DESC
            LIMIT 50
          `
          focusing = []
        }
        activities = []
      }
      if (!Array.isArray(posts)) posts = posts?.rows || []
      if (!Array.isArray(focusing)) focusing = focusing?.rows || []
      if (!Array.isArray(activities)) activities = activities?.rows || []
      const hasMoreActivities = activities.length > pageSize
      activities = activities.slice(0, pageSize)
      sendJson(res, 200, {
        posts: posts.map((post) => ({
          ...post,
          handle: post.handle.startsWith('@') ? post.handle : `@${post.handle}`,
          avatar: post.name.split(/\\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
          time: new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(
            -Math.max(0, Math.floor((Date.now() - new Date(post.createdAt).getTime()) / 60_000)),
            'minute',
          ),
          likes: Number(post.likes),
          liked: Boolean(post.liked),
        })),
        activities: activities.map((activity) => ({
          ...activity,
          handle: activity.handle.startsWith('@') ? activity.handle : `@${activity.handle}`,
          avatar: activity.name.split(/\\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
          durationMinutes: Number(activity.durationMinutes || 0),
          xpAwarded: Number(activity.xpAwarded || 0),
          kudos: Number(activity.kudos || 0),
          kudosByMe: Boolean(activity.kudosByMe),
        })),
        activitiesPage: page,
        hasMoreActivities,
        focusing: focusing.map((person) => ({
          ...person,
          handle: person.handle.startsWith('@') ? person.handle : `@${person.handle}`,
        })),
      })
      return
    }

    assertSameOrigin(req)
    const body = await readJson(req, 3 * 1024 * 1024)
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : null
    const photoData = typeof body.photoData === 'string' ? body.photoData : null
    if (!text || text.length > 220) throw new ApiError(400, 'Write a post between 1 and 220 characters.')
    if (photoData && !sessionId) throw new ApiError(400, 'A session photo must be attached to a completed session.')
    if (sessionId && !/^[0-9a-f-]{36}$/i.test(sessionId)) throw new ApiError(400, 'Session id is invalid.')

    let photoUrl = null
    let photoPath = null
    let challengeTitle = ''
    if (sessionId) {
      const [session] = await sql`
        SELECT s.id, s.challenge_id, c.title AS challenge_title, s.photo_path
        FROM focus_sessions s
        JOIN challenges c ON c.id = s.challenge_id
        WHERE s.id = ${sessionId}::uuid AND s.user_id = ${user.id} AND s.status = 'completed'
      `
      if (!session) throw new ApiError(404, 'Completed session not found.')
      if (photoData) {
        if (session.photo_path) throw new ApiError(409, 'This session already has a photo highlight.')
        const uploaded = await uploadSessionPhoto({ userId: user.id, sessionId, data: photoData })
        photoPath = uploaded.path
        photoUrl = uploaded.url
        challengeTitle = session.challenge_title
      } else {
        throw new ApiError(400, 'Choose a photo for your session highlight.')
      }
    }

    const postId = randomUUID()
    const [post] = sessionId
      ? await sql`
          WITH saved_session AS (
            UPDATE focus_sessions
            SET photo_path = ${photoPath}
            WHERE id = ${sessionId}::uuid AND user_id = ${user.id}
              AND status = 'completed' AND photo_path IS NULL
            RETURNING id
          )
          INSERT INTO community_posts (id, user_id, session_id, challenge_id, challenge_title, body, photo_url)
          SELECT ${postId}, ${user.id}, saved_session.id, s.challenge_id, ${challengeTitle}, ${text}, ${photoUrl}
          FROM saved_session
          JOIN focus_sessions s ON s.id = saved_session.id
          RETURNING id
        `
      : await sql`
          INSERT INTO community_posts (id, user_id, body)
          VALUES (${postId}, ${user.id}, ${text})
          RETURNING id
        `
    if (!post) throw new ApiError(409, 'This session already has a photo highlight.')
    sendJson(res, 201, { id: post.id })
  } catch (error) {
    handleApiError(res, error)
  }
}
