import { randomUUID } from 'node:crypto'
import { requireUser } from '../../server/auth.js'
import { getDb } from '../../server/db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../../server/http.js'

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
      INSERT INTO post_comments (id, post_id, user_id, body)
      SELECT ${randomUUID()}, p.id, ${user.id}, ${text}
      FROM community_posts p
      WHERE p.id = ${postId}::uuid
      RETURNING body, created_at AS "createdAt"
    `
    if (!comment) throw new ApiError(404, 'Post not found.')
    sendJson(res, 201, { comment: { ...comment, name: user.name } })
  } catch (error) {
    handleApiError(res, error)
  }
}
