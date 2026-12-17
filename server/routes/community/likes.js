import { requireUser } from '../../auth.js'
import { getDb } from '../../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return
  try {
    assertSameOrigin(req)
    const user = await requireUser(req, res)
    const body = await readJson(req)
    const postId = typeof body.postId === 'string' ? body.postId : ''
    if (!/^[0-9a-f-]{36}$/i.test(postId)) throw new ApiError(400, 'Post id is invalid.')
    if (typeof body.liked !== 'boolean') throw new ApiError(400, 'Reaction state is invalid.')
    const sql = getDb()
    const [post] = await sql`
      SELECT p.id, p.user_id FROM community_posts p JOIN app_users author ON author.id = p.user_id
      WHERE p.id = ${postId}::uuid
        AND (author.profile_visibility = 'public' OR author.id = ${user.id}
          OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = author.id))
        AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
          (b.blocker_id = ${user.id} AND b.blocked_id = author.id) OR
          (b.blocker_id = author.id AND b.blocked_id = ${user.id}))
    `
    if (!post) throw new ApiError(404, 'Post not found or not available to you.')
    if (body.liked) {
      await sql`
        WITH created AS (
          INSERT INTO post_likes (post_id, user_id)
          VALUES (${postId}::uuid, ${user.id})
          ON CONFLICT DO NOTHING
          RETURNING post_id
        ), notified AS (
          INSERT INTO notifications (recipient_id, actor_id, type, entity_type, entity_id, dedupe_key)
          SELECT ${post.user_id}, ${user.id}, 'like', 'post', ${postId}::uuid,
            'like:' || ${postId}::text || ':' || ${user.id}::text || ':' || clock_timestamp()::text
          FROM created
          WHERE ${post.user_id} <> ${user.id}
          ON CONFLICT (dedupe_key) DO NOTHING
          RETURNING id
        )
        SELECT post_id FROM created
      `
    } else {
      await sql`DELETE FROM post_likes WHERE post_id = ${postId}::uuid AND user_id = ${user.id}`
    }
    const [updated] = await sql`
      UPDATE community_posts
      SET likes = (SELECT count(*)::integer FROM post_likes WHERE post_id = ${postId}::uuid)
      WHERE id = ${postId}::uuid
      RETURNING likes
    `
    sendJson(res, 200, { liked: body.liked, likes: Number(updated.likes) })
  } catch (error) {
    handleApiError(res, error)
  }
}
