import { requireUser } from '../../auth.js'
import { getDb } from '../../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../../http.js'

const uuidPattern = /^[0-9a-f-]{36}$/i
const handlePattern = /^[a-z0-9_]{3,24}$/

function normalizeHandle(value) {
  return typeof value === 'string' ? value.trim().replace(/^@/, '').toLowerCase() : ''
}
function encodeCursor(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}
function decodeCursor(value) {
  if (!value) return null
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
    if (!parsed || typeof parsed !== 'object') throw new Error('invalid')
    return parsed
  } catch {
    throw new ApiError(400, 'This list cursor is invalid. Refresh and try again.')
  }
}
function relativeTime(value) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000))
  if (minutes < 60) return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-hours, 'hour')
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-Math.floor(hours / 24), 'day')
}

export default async function handler(req, res) {
  try {
    const user = await requireUser(req, res)
    const sql = getDb()
    const url = new URL(req.url, 'http://localhost')
    const path = url.pathname.replace(/\/$/, '')

    if (path === '/api/community/interests') {
      if (!allowMethod(req, res, ['GET'])) return
      const interests = await sql`
        SELECT i.id, i.name, i.slug, i.category,
          EXISTS (SELECT 1 FROM user_interests ui WHERE ui.user_id = ${user.id} AND ui.interest_id = i.id) AS selected
        FROM community_interests i
        WHERE i.active = true
        ORDER BY i.category, i.name
      `
      sendJson(res, 200, { interests: interests.map(item => ({ ...item, selected: Boolean(item.selected) })) })
      return
    }

    if (path === '/api/community/interests/me') {
      if (!allowMethod(req, res, ['GET', 'PUT'])) return
      if (req.method === 'GET') {
        const interests = await sql`
          SELECT i.id, i.name, i.slug, i.category
          FROM user_interests ui JOIN community_interests i ON i.id = ui.interest_id
          WHERE ui.user_id = ${user.id} AND i.active = true
          ORDER BY i.category, i.name
        `
        sendJson(res, 200, { interests })
        return
      }
      assertSameOrigin(req)
      const body = await readJson(req)
      if (!Array.isArray(body.interestIds) || body.interestIds.length > 10) {
        throw new ApiError(400, 'Choose up to 10 interests.')
      }
      const interestIds = [...new Set(body.interestIds)]
      if (interestIds.some(id => typeof id !== 'string' || !uuidPattern.test(id))) {
        throw new ApiError(400, 'One or more interests are invalid.')
      }
      const [saved] = await sql`
        WITH desired AS (
          SELECT unnest(${interestIds}::uuid[]) AS interest_id
        ), removed AS (
          DELETE FROM user_interests
          WHERE user_id = ${user.id}
            AND interest_id NOT IN (SELECT interest_id FROM desired)
          RETURNING interest_id
        ), inserted AS (
          INSERT INTO user_interests (user_id, interest_id)
          SELECT ${user.id}, d.interest_id
          FROM desired d
          JOIN community_interests i ON i.id = d.interest_id AND i.active = true
          ON CONFLICT DO NOTHING
          RETURNING interest_id
        )
        SELECT
          (SELECT count(*)::integer
           FROM desired d JOIN community_interests i ON i.id = d.interest_id AND i.active = true) AS selected_count,
          (SELECT count(*)::integer FROM desired) AS requested_count
      `
      if (Number(saved?.selected_count) !== interestIds.length) {
        throw new ApiError(400, 'One or more selected interests are unavailable.')
      }
      const interests = await sql`
        SELECT i.id, i.name, i.slug, i.category
        FROM user_interests ui JOIN community_interests i ON i.id = ui.interest_id
        WHERE ui.user_id = ${user.id} ORDER BY i.category, i.name
      `
      sendJson(res, 200, { interests })
      return
    }

    if (path === '/api/community/discover') {
      if (!allowMethod(req, res, ['GET'])) return
      const selected = await sql`
        SELECT count(*)::integer AS count FROM user_interests WHERE user_id = ${user.id}
      `
      if (!Number(selected[0]?.count)) {
        sendJson(res, 200, { people: [], nextCursor: null, needsInterests: true })
        return
      }
      const limit = Math.min(30, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '20', 10) || 20))
      const cursor = decodeCursor(url.searchParams.get('cursor'))
      if (cursor && (!Number.isInteger(Number(cursor.sharedCount)) || !Number.isInteger(Number(cursor.mutualCount)) || !uuidPattern.test(cursor.id || ''))) {
        throw new ApiError(400, 'This discovery cursor is invalid. Refresh and try again.')
      }
      const sharedCount = Number(cursor?.sharedCount || 0)
      const mutualCount = Number(cursor?.mutualCount || 0)
      const cursorId = cursor?.id || 'ffffffff-ffff-ffff-ffff-ffffffffffff'
      const people = await sql`
        WITH my_interests AS (
          SELECT interest_id FROM user_interests WHERE user_id = ${user.id}
        ), candidates AS (
          SELECT u.id, u.name, u.username, u.profile_bio AS bio,
            u.avatar_url AS "avatarUrl", u.profile_visibility AS visibility,
            count(DISTINCT ui.interest_id)::integer AS "sharedCount",
            COALESCE(array_agg(DISTINCT i.name) FILTER (WHERE i.name IS NOT NULL), ARRAY[]::text[]) AS "sharedInterests",
            (SELECT count(*)::integer
             FROM user_follows mutual
             WHERE mutual.follower_id = u.id
               AND mutual.followed_id IN (SELECT followed_id FROM user_follows WHERE follower_id = ${user.id})) AS "mutualCount",
            COALESCE((SELECT max(a.created_at) FROM community_activities a WHERE a.user_id = u.id), u.created_at) AS "lastActive"
          FROM app_users u
          JOIN user_interests ui ON ui.user_id = u.id
          JOIN community_interests i ON i.id = ui.interest_id
          WHERE u.id <> ${user.id}
            AND ui.interest_id IN (SELECT interest_id FROM my_interests)
            AND (u.profile_visibility = 'public' OR EXISTS (
              SELECT 1 FROM user_follows allowed WHERE allowed.follower_id = ${user.id} AND allowed.followed_id = u.id
            ))
            AND NOT EXISTS (SELECT 1 FROM user_follows existing WHERE existing.follower_id = ${user.id} AND existing.followed_id = u.id)
            AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
              (b.blocker_id = ${user.id} AND b.blocked_id = u.id) OR
              (b.blocker_id = u.id AND b.blocked_id = ${user.id}))
          GROUP BY u.id, u.name, u.username, u.profile_bio, u.avatar_url, u.profile_visibility, u.created_at
        )
        SELECT * FROM candidates c
        WHERE NOT ${Boolean(cursor)}
          OR c."sharedCount" < ${sharedCount}
          OR (c."sharedCount" = ${sharedCount} AND c."mutualCount" < ${mutualCount})
          OR (c."sharedCount" = ${sharedCount} AND c."mutualCount" = ${mutualCount} AND c.id > ${cursorId}::uuid)
        ORDER BY c."sharedCount" DESC, c."mutualCount" DESC, c.id ASC
        LIMIT ${limit + 1}
      `
      const hasMore = people.length > limit
      const page = people.slice(0, limit)
      const last = page[page.length - 1]
      sendJson(res, 200, {
        people: page.map(person => ({
          ...person,
          handle: person.username.startsWith('@') ? person.username : '@' + person.username,
          avatarUrl: person.avatarUrl || '',
          sharedInterests: person.sharedInterests || [],
        })),
        nextCursor: hasMore && last ? encodeCursor({
          sharedCount: Number(last.sharedCount),
          mutualCount: Number(last.mutualCount),
          id: last.id,
        }) : null,
        needsInterests: false,
      })
      return
    }

    if (path === '/api/community/profile') {
      if (!allowMethod(req, res, ['GET'])) return
      const handle = normalizeHandle(url.searchParams.get('handle') || user.username)
      if (!handlePattern.test(handle)) throw new ApiError(400, 'Choose a valid profile handle.')
      const [member] = await sql`
        SELECT u.id, u.name, u.username, u.profile_bio AS bio, u.avatar_url AS "avatarUrl",
          u.profile_visibility AS visibility, u.created_at AS "createdAt",
          EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = u.id) AS following,
          EXISTS (SELECT 1 FROM follow_requests fr WHERE fr.requester_id = ${user.id} AND fr.recipient_id = u.id AND fr.status = 'pending') AS "requestPending",
          EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = u.id AND f.followed_id = ${user.id}) AS "followsViewer"
        FROM app_users u
        WHERE lower(replace(u.username, '@', '')) = ${handle}
          AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
            (b.blocker_id = ${user.id} AND b.blocked_id = u.id) OR
            (b.blocker_id = u.id AND b.blocked_id = ${user.id}))
      `
      if (!member) throw new ApiError(404, 'This profile is not available.')
      const isOwner = member.id === user.id
      const canView = isOwner || member.visibility === 'public' || Boolean(member.following)
      if (!canView) throw new ApiError(404, 'This profile is private.')
      const [stats] = await sql`
        SELECT p.total_xp AS "totalXp", p.streak AS "currentStreak", p.best_streak AS "longestStreak",
          (SELECT count(*)::integer FROM focus_sessions s WHERE s.user_id = ${member.id} AND s.status = 'completed') AS "sessionCount",
          (SELECT COALESCE(sum(EXTRACT(EPOCH FROM (s.ends_at - s.started_at)) - s.paused_seconds), 0)::bigint
            FROM focus_sessions s WHERE s.user_id = ${member.id} AND s.status = 'completed') AS "totalFocusSeconds",
          (SELECT count(*)::integer FROM user_challenges uc WHERE uc.user_id = ${member.id} AND uc.joined AND uc.completed) AS "completedChallenges",
          (SELECT count(*)::integer FROM achievement_awards aa WHERE aa.user_id = ${member.id}) AS "achievementCount"
        FROM user_progress p WHERE p.user_id = ${member.id}
      `
      const [counts] = await sql`
        SELECT
          (SELECT count(*)::integer FROM user_follows f WHERE f.followed_id = ${member.id}) AS followers,
          (SELECT count(*)::integer FROM user_follows f WHERE f.follower_id = ${member.id}) AS following,
          (SELECT count(*)::integer FROM community_posts p WHERE p.user_id = ${member.id}) AS posts
      `
      const interests = await sql`
        SELECT i.id, i.name, i.slug, i.category
        FROM user_interests ui JOIN community_interests i ON i.id = ui.interest_id
        WHERE ui.user_id = ${member.id} ORDER BY i.category, i.name
      `
      const achievements = await sql`
        SELECT achievement_key AS key, awarded_at AS "awardedAt"
        FROM achievement_awards WHERE user_id = ${member.id}
        ORDER BY awarded_at DESC LIMIT 20
      `
      const posts = await sql`
        SELECT p.id, p.body AS text, p.photo_url AS image, p.challenge_title AS challenge,
          p.created_at AS "createdAt",
          (SELECT count(*)::integer FROM post_likes l WHERE l.post_id = p.id) AS likes,
          (SELECT count(*)::integer FROM post_comments c WHERE c.post_id = p.id) AS "commentCount"
        FROM community_posts p
        WHERE p.user_id = ${member.id}
        ORDER BY p.created_at DESC, p.id DESC
        LIMIT 20
      `
      sendJson(res, 200, {
        profile: {
          id: member.id, name: member.name,
          username: member.username.startsWith('@') ? member.username : '@' + member.username,
          bio: member.bio || '', avatarUrl: member.avatarUrl || '',
          visibility: member.visibility, createdAt: member.createdAt,
          relationship: { following: Boolean(member.following), requestPending: Boolean(member.requestPending), followsViewer: Boolean(member.followsViewer), isOwner },
          counts: { followers: Number(counts?.followers || 0), following: Number(counts?.following || 0), posts: Number(counts?.posts || 0) },
          stats: {
            totalXp: Number(stats?.totalXp || 0), currentStreak: Number(stats?.currentStreak || 0),
            longestStreak: Number(stats?.longestStreak || 0), sessionCount: Number(stats?.sessionCount || 0),
            totalFocusSeconds: Number(stats?.totalFocusSeconds || 0),
            completedChallenges: Number(stats?.completedChallenges || 0),
            achievementCount: Number(stats?.achievementCount || 0),
          },
          interests, achievements,
          posts: posts.map(post => ({ ...post, likes: Number(post.likes), commentCount: Number(post.commentCount), time: relativeTime(post.createdAt) })),
        },
      })
      return
    }

    if (path === '/api/community/post') {
      if (!allowMethod(req, res, ['GET'])) return
      const postId = url.searchParams.get('id') || ''
      if (!uuidPattern.test(postId)) throw new ApiError(400, 'Post id is invalid.')
      const [post] = await sql`
        SELECT p.id, p.user_id AS "userId", u.name, u.username AS handle,
          u.avatar_url AS "avatarUrl", p.body AS text, p.photo_url AS image,
          p.challenge_title AS challenge, p.created_at AS "createdAt",
          (SELECT count(*)::integer FROM post_likes l WHERE l.post_id = p.id) AS likes,
          EXISTS (SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = ${user.id}) AS liked,
          COALESCE((SELECT jsonb_agg(jsonb_build_object('name', cu.name, 'avatarUrl', cu.avatar_url, 'body', c.body) ORDER BY c.created_at)
            FROM post_comments c JOIN app_users cu ON cu.id = c.user_id
            WHERE c.post_id = p.id
              AND (cu.profile_visibility = 'public' OR cu.id = ${user.id}
                OR EXISTS (SELECT 1 FROM user_follows cf WHERE cf.follower_id = ${user.id} AND cf.followed_id = cu.id))
              AND NOT EXISTS (SELECT 1 FROM user_blocks cb WHERE
                (cb.blocker_id = ${user.id} AND cb.blocked_id = cu.id) OR
                (cb.blocker_id = cu.id AND cb.blocked_id = ${user.id})
            ), '[]'::jsonb) AS comments
        FROM community_posts p JOIN app_users u ON u.id = p.user_id
        WHERE p.id = ${postId}::uuid
          AND (u.profile_visibility = 'public' OR u.id = ${user.id}
            OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = u.id))
          AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
            (b.blocker_id = ${user.id} AND b.blocked_id = u.id) OR
            (b.blocker_id = u.id AND b.blocked_id = ${user.id}))
      `
      if (!post) throw new ApiError(404, 'Post not found or not available to you.')
      post.handle = post.handle.startsWith('@') ? post.handle : '@' + post.handle
      post.avatar = post.name.split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase()
      post.likes = Number(post.likes)
      post.liked = Boolean(post.liked)
      post.comments = Array.isArray(post.comments) ? post.comments : []
      post.time = relativeTime(post.createdAt)
      sendJson(res, 200, { post })
      return
    }

    if (path === '/api/community/saved') {
      if (!allowMethod(req, res, ['GET', 'POST', 'DELETE'])) return
      if (req.method === 'GET') {
        const limit = Math.min(30, Math.max(1, Number.parseInt(url.searchParams.get('limit') || '20', 10) || 20))
        const cursor = decodeCursor(url.searchParams.get('cursor'))
        if (cursor && (!cursor.createdAt || !uuidPattern.test(cursor.id || ''))) {
          throw new ApiError(400, 'This saved-post cursor is invalid. Refresh and try again.')
        }
        const createdAt = cursor?.createdAt || '9999-12-31T23:59:59.999Z'
        const id = cursor?.id || 'ffffffff-ffff-ffff-ffff-ffffffffffff'
        const rows = await sql`
          SELECT p.id, p.user_id AS "userId", u.name, u.username AS handle, u.avatar_url AS "avatarUrl",
            p.body AS text, p.photo_url AS image, p.challenge_title AS challenge, p.created_at AS "createdAt",
            sp.created_at AS "savedAt",
            (SELECT count(*)::integer FROM post_likes l WHERE l.post_id = p.id) AS likes,
            (SELECT count(*)::integer FROM post_comments c WHERE c.post_id = p.id) AS "commentCount"
          FROM saved_posts sp
          JOIN community_posts p ON p.id = sp.post_id
          JOIN app_users u ON u.id = p.user_id
          WHERE sp.user_id = ${user.id}
            AND (sp.created_at, sp.post_id) < (${createdAt}::timestamptz, ${id}::uuid)
            AND (u.profile_visibility = 'public' OR u.id = ${user.id}
              OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = u.id))
            AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
              (b.blocker_id = ${user.id} AND b.blocked_id = u.id) OR
              (b.blocker_id = u.id AND b.blocked_id = ${user.id}))
          ORDER BY sp.created_at DESC, sp.post_id DESC
          LIMIT ${limit + 1}
        `
        const hasMore = rows.length > limit
        const page = rows.slice(0, limit)
        const last = page[page.length - 1]
        sendJson(res, 200, {
          posts: page.map(post => ({
            ...post, handle: post.handle.startsWith('@') ? post.handle : '@' + post.handle,
            avatarUrl: post.avatarUrl || '', likes: Number(post.likes), commentCount: Number(post.commentCount),
            time: relativeTime(post.createdAt),
          })),
          nextCursor: hasMore && last ? encodeCursor({ createdAt: last.savedAt, id: last.id }) : null,
        })
        return
      }
      assertSameOrigin(req)
      const body = await readJson(req)
      const postId = typeof body.postId === 'string' ? body.postId : ''
      if (!uuidPattern.test(postId)) throw new ApiError(400, 'Post id is invalid.')
      if (req.method === 'POST') {
        const [post] = await sql`
          SELECT p.id FROM community_posts p JOIN app_users u ON u.id = p.user_id
          WHERE p.id = ${postId}::uuid
            AND (u.profile_visibility = 'public' OR u.id = ${user.id}
              OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = u.id))
            AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
              (b.blocker_id = ${user.id} AND b.blocked_id = u.id) OR
              (b.blocker_id = u.id AND b.blocked_id = ${user.id}))
        `
        if (!post) throw new ApiError(404, 'Post not found or not available to you.')
        await sql`
          INSERT INTO saved_posts (user_id, post_id)
          VALUES (${user.id}, ${postId}::uuid)
          ON CONFLICT DO NOTHING
        `
        sendJson(res, 200, { saved: true, postId })
        return
      }
      await sql`DELETE FROM saved_posts WHERE user_id = ${user.id} AND post_id = ${postId}::uuid`
      sendJson(res, 200, { saved: false, postId })
      return
    }

    throw new ApiError(404, 'Community route not found.')
  } catch (error) {
    if (error.code === '42P01') {
      sendJson(res, 503, { error: 'Community Release 2 database setup is not complete yet. Please try again shortly.' })
      return
    }
    handleApiError(res, error)
  }
}
