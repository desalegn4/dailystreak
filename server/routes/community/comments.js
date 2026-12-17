import { randomUUID } from 'node:crypto'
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
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    if (!/^[0-9a-f-]{36}$/i.test(postId)) throw new ApiError(400, 'Post id is invalid.')
    if (!text || text.length > 300) throw new ApiError(400, 'Write a comment between 1 and 300 characters.')
    const sql = getDb()
    const [comment] = await sql`
      WITH created AS (
        INSERT INTO post_comments (id, post_id, user_id, body)
        SELECT ${randomUUID()}, p.id, ${user.id}, ${text}
        FROM community_posts p JOIN app_users author ON author.id = p.user_id
        WHERE p.id = ${postId}::uuid
          AND (author.profile_visibility = 'public' OR author.id = ${user.id}
            OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = author.id))
          AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
            (b.blocker_id = ${user.id} AND b.blocked_id = author.id) OR
            (b.blocker_id = author.id AND b.blocked_id = ${user.id}))
        RETURNING id, post_id, body, created_at AS "createdAt"
      ), notified AS (
        INSERT INTO notifications (recipient_id, actor_id, type, entity_type, entity_id, dedupe_key)
        SELECT p.user_id, ${user.id}, 'comment', 'post', created.id, 'comment:' || created.id::text
        FROM created JOIN community_posts p ON p.id = created.post_id
        WHERE p.user_id <> ${user.id}
        ON CONFLICT (dedupe_key) DO NOTHING
        RETURNING id
      )
      SELECT id, body, "createdAt" FROM created
    `
    if (!comment) throw new ApiError(404, 'Post not found or not available to you.')
    sendJson(res, 201, { comment: { ...comment, name: user.name } })
  } catch (error) {
    handleApiError(res, error)
  }
}
