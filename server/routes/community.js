import { randomUUID } from 'node:crypto'
import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { uploadSessionPhoto } from '../supabase.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET', 'POST', 'DELETE'])) return

  try {
    const user = await requireUser(req, res)
    const sql = getDb()
    if (req.method === 'GET') {
      let posts = []
      let focusing = []
      try {
        posts = await sql`
          SELECT p.id, u.name, u.username AS handle, u.avatar_url AS "avatarUrl", p.body AS text, p.challenge_title AS challenge,
            p.photo_url AS image, p.likes, p.created_at AS "createdAt",
            EXISTS(SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = ${user.id}) AS liked,
            COALESCE((
              SELECT jsonb_agg(jsonb_build_object('name', cu.name, 'avatarUrl', cu.avatar_url, 'body', c.body) ORDER BY c.created_at)
              FROM post_comments c JOIN app_users cu ON cu.id = c.user_id
              WHERE c.post_id = p.id
                AND NOT EXISTS (
                  SELECT 1 FROM user_blocks b
                  WHERE (b.blocker_id = ${user.id} AND b.blocked_id = c.user_id)
                     OR (b.blocker_id = c.user_id AND b.blocked_id = ${user.id})
                )
            ), '[]'::jsonb) AS comments
          FROM community_posts p JOIN app_users u ON u.id = p.user_id
          WHERE NOT EXISTS (
            SELECT 1 FROM user_blocks b
            WHERE (b.blocker_id = ${user.id} AND b.blocked_id = p.user_id)
               OR (b.blocker_id = p.user_id AND b.blocked_id = ${user.id})
          )
          ORDER BY p.created_at DESC
          LIMIT 50
        `
        focusing = await sql`
          SELECT u.name, u.username AS handle, u.avatar_url AS "avatarUrl", c.title AS challenge, s.ends_at AS "endsAt"
          FROM focus_sessions s
          JOIN app_users u ON u.id = s.user_id
          JOIN challenges c ON c.id = s.challenge_id
          WHERE s.status = 'active' AND s.ends_at > now()
            AND NOT EXISTS (
              SELECT 1 FROM user_blocks b
              WHERE (b.blocker_id = ${user.id} AND b.blocked_id = s.user_id)
                 OR (b.blocker_id = s.user_id AND b.blocked_id = ${user.id})
            )
          ORDER BY s.started_at DESC
          LIMIT 30
        `
      } catch (error) {
        if (error.code !== '42P01') throw error
        // Keep the existing community feed available until migration 006 is applied.
        posts = await sql`
          SELECT p.id, u.name, u.username AS handle, p.body AS text, p.challenge_title AS challenge,
            p.photo_url AS image, p.likes, p.created_at AS "createdAt",
            EXISTS(SELECT 1 FROM post_likes l WHERE l.post_id = p.id AND l.user_id = ${user.id}) AS liked,
            COALESCE((
              SELECT jsonb_agg(jsonb_build_object('name', cu.name, 'body', c.body) ORDER BY c.created_at)
              FROM post_comments c JOIN app_users cu ON cu.id = c.user_id
              WHERE c.post_id = p.id
            ), '[]'::jsonb) AS comments
          FROM community_posts p JOIN app_users u ON u.id = p.user_id
          ORDER BY p.created_at DESC
          LIMIT 50
        `
        focusing = await sql`
          SELECT u.name, u.username AS handle, c.title AS challenge, s.ends_at AS "endsAt"
          FROM focus_sessions s
          JOIN app_users u ON u.id = s.user_id
          JOIN challenges c ON c.id = s.challenge_id
          WHERE s.status = 'active' AND s.ends_at > now()
          ORDER BY s.started_at DESC
          LIMIT 30
        `
      }
      if (!Array.isArray(posts)) posts = posts?.rows || []
      if (!Array.isArray(focusing)) focusing = focusing?.rows || []
      sendJson(res, 200, {
        posts: posts.map((post) => ({
          ...post,
          handle: post.handle.startsWith('@') ? post.handle : `@${post.handle}`,
          avatar: post.name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
          avatarUrl: post.avatarUrl || '',
          time: new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(
            -Math.max(0, Math.floor((Date.now() - new Date(post.createdAt).getTime()) / 60_000)),
            'minute',
          ),
          likes: Number(post.likes),
          liked: Boolean(post.liked),
        })),
        focusing,
      })
      return
    }

    if (req.method === 'DELETE') {
      assertSameOrigin(req)
      const body = await readJson(req, 16 * 1024)
      const postId = typeof body.postId === 'string' ? body.postId : ''
      if (!/^[0-9a-f-]{36}$/i.test(postId)) throw new ApiError(400, 'Post id is invalid.')
      const [deleted] = await sql`
        DELETE FROM community_posts
        WHERE id = ${postId}::uuid AND user_id = ${user.id}
        RETURNING id
      `
      if (!deleted) throw new ApiError(404, 'Post not found or you do not have permission to delete it.')
      sendJson(res, 200, { id: deleted.id, deleted: true })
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
      if (session.photo_path) {
        // Treat a retry after a lost response as success when the original post exists.
        const [existingPost] = await sql`
          SELECT id FROM community_posts
          WHERE session_id = ${sessionId}::uuid AND user_id = ${user.id}
          LIMIT 1
        `
        if (existingPost) {
          sendJson(res, 200, { id: existingPost.id, alreadyPosted: true })
          return
        }
        throw new ApiError(409, 'This session photo is already attached to a highlight.')
      }
      if (photoData) {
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
