import { requireUser } from '../../auth.js'
import { getDb } from '../../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../../http.js'

function normalizeHandle(value) {
  return typeof value === 'string' ? value.trim().replace(/^@/, '').toLowerCase() : ''
}

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return

  try {
    assertSameOrigin(req)
    const user = await requireUser(req, res)
    const body = await readJson(req)
    const sql = getDb()

    if (body.action === 'report') {
      const postId = typeof body.postId === 'string' ? body.postId : ''
      const reason = typeof body.reason === 'string' ? body.reason.trim() : 'community_guidelines'
      if (!/^[0-9a-f-]{36}$/i.test(postId)) throw new ApiError(400, 'Post id is invalid.')
      if (reason.length < 3 || reason.length > 100) throw new ApiError(400, 'Report reason must be 3–100 characters.')
      const [post] = await sql`
        SELECT p.user_id FROM community_posts p JOIN app_users author ON author.id = p.user_id
        WHERE p.id = ${postId}::uuid
          AND (author.profile_visibility = 'public' OR author.id = ${user.id}
            OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = author.id))
          AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
            (b.blocker_id = ${user.id} AND b.blocked_id = author.id) OR
            (b.blocker_id = author.id AND b.blocked_id = ${user.id}))
      `
      if (!post) throw new ApiError(404, 'This post is no longer available.')
      if (post.user_id === user.id) throw new ApiError(400, 'You cannot report your own post.')
      await sql`
        INSERT INTO post_reports (reporter_id, post_id, reason)
        VALUES (${user.id}::uuid, ${postId}::uuid, ${reason})
        ON CONFLICT (reporter_id, post_id) DO NOTHING
      `
      sendJson(res, 200, { reported: true })
      return
    }

    if (body.action === 'block') {
      const handle = normalizeHandle(body.handle)
      if (!/^[a-z0-9_]{3,24}$/.test(handle)) throw new ApiError(400, 'Choose a valid account to block.')
      const [target] = await sql`SELECT id FROM app_users WHERE lower(replace(username, '@', '')) = ${handle}`
      if (!target) throw new ApiError(404, 'That account could not be found.')
      if (target.id === user.id) throw new ApiError(400, 'You cannot block your own account.')
      await sql`
        INSERT INTO user_blocks (blocker_id, blocked_id)
        VALUES (${user.id}::uuid, ${target.id}::uuid)
        ON CONFLICT (blocker_id, blocked_id) DO NOTHING
      `
      await sql`
        UPDATE follow_requests SET status = 'cancelled', responded_at = now()
        WHERE status = 'pending' AND (
          (requester_id = ${user.id}::uuid AND recipient_id = ${target.id}::uuid) OR
          (requester_id = ${target.id}::uuid AND recipient_id = ${user.id}::uuid)
        )
      `
      await sql`
        DELETE FROM user_follows
        WHERE (follower_id = ${user.id}::uuid AND followed_id = ${target.id}::uuid)
           OR (follower_id = ${target.id}::uuid AND followed_id = ${user.id}::uuid)
      `
      sendJson(res, 200, { blocked: true, handle: `@${handle}` })
      return
    }

    throw new ApiError(400, 'Choose a supported community action.')
  } catch (error) {
    if (error.code === '42P01') {
      sendJson(res, 503, { error: 'Community safety tools are being set up. Apply the latest Neon migration and try again.' })
      return
    }
    handleApiError(res, error)
  }
}
