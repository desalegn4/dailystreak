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
    if (!/^[0-9a-f-]{36}$/i.test(postId)) throw new ApiError(400, 'Post id is invalid.')

    const sql = getDb()
    const [post] = await sql`SELECT id FROM community_posts WHERE id = ${postId}::uuid`
    if (!post) throw new ApiError(404, 'Post not found.')
    const [existing] = await sql`
      DELETE FROM post_likes
      WHERE post_id = ${postId}::uuid AND user_id = ${user.id}
      RETURNING post_id
    `
    const liked = !existing
    if (liked) {
      await sql`INSERT INTO post_likes (post_id, user_id) VALUES (${postId}::uuid, ${user.id}) ON CONFLICT DO NOTHING`
    }
    const [updated] = await sql`
      UPDATE community_posts
      SET likes = (SELECT count(*)::integer FROM post_likes WHERE post_id = ${postId}::uuid)
      WHERE id = ${postId}::uuid
      RETURNING likes
    `
    sendJson(res, 200, { liked, likes: Number(updated.likes) })
  } catch (error) {
    handleApiError(res, error)
  }
}
