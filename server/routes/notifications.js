import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../http.js'

const uuidPattern = /^[0-9a-f-]{36}$/i
function encodeCursor(value) { return Buffer.from(JSON.stringify(value)).toString('base64url') }
function decodeCursor(value) {
  if (!value) return null
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
    if (!parsed?.createdAt || !uuidPattern.test(parsed.id || '')) throw new Error('invalid')
    return parsed
  } catch { throw new ApiError(400, 'Notification cursor is invalid. Refresh and try again.') }
}

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET', 'PATCH'])) return
  try {
    const user = await requireUser(req, res)
    const sql = getDb()
    if (req.method === 'PATCH') {
      assertSameOrigin(req)
      const body = await readJson(req)
      if (body.markAllRead === true) {
        const result = await sql`
          UPDATE notifications SET read_at = now()
          WHERE recipient_id = ${user.id} AND read_at IS NULL
        `
        sendJson(res, 200, { markedRead: true, count: result.count ?? null })
        return
      }
      const id = typeof body.notificationId === 'string' ? body.notificationId : ''
      if (!uuidPattern.test(id)) throw new ApiError(400, 'Notification id is invalid.')
      const [updated] = await sql`
        UPDATE notifications SET read_at = COALESCE(read_at, now())
        WHERE id = ${id}::uuid AND recipient_id = ${user.id}
        RETURNING id, read_at AS "readAt"
      `
      if (!updated) throw new ApiError(404, 'Notification not found.')
      sendJson(res, 200, { notification: updated })
      return
    }

    const limit = Math.min(50, Math.max(1, Number.parseInt(new URL(req.url, 'http://localhost').searchParams.get('limit') || '20', 10) || 20))
    const params = new URL(req.url, 'http://localhost').searchParams
    const cursor = decodeCursor(params.get('cursor'))
    const createdAt = cursor?.createdAt || '9999-12-31T23:59:59.999Z'
    const id = cursor?.id || 'ffffffff-ffff-ffff-ffff-ffffffffffff'
    const [rows, counts] = await Promise.all([
      sql`
        SELECT n.id, n.type, n.entity_type AS "entityType", n.entity_id AS "entityId",
          n.read_at AS "readAt", n.created_at AS "createdAt",
          a.name AS "actorName", a.username AS "actorUsername", a.avatar_url AS "actorAvatarUrl"
        FROM notifications n JOIN app_users a ON a.id = n.actor_id
        WHERE n.recipient_id = ${user.id}
          AND (n.created_at, n.id) < (${createdAt}::timestamptz, ${id}::uuid)
          AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
            (b.blocker_id = ${user.id} AND b.blocked_id = n.actor_id) OR
            (b.blocker_id = n.actor_id AND b.blocked_id = ${user.id}))
          AND (
            n.entity_type IS DISTINCT FROM 'post'
            OR EXISTS (
              SELECT 1 FROM community_posts p JOIN app_users author ON author.id = p.user_id
              WHERE p.id = n.entity_id
                AND (author.profile_visibility = 'public' OR author.id = ${user.id}
                  OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = author.id))
                AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
                  (b.blocker_id = ${user.id} AND b.blocked_id = author.id) OR
                  (b.blocker_id = author.id AND b.blocked_id = ${user.id}))
            )
          )
          AND (
            n.entity_type IS DISTINCT FROM 'activity'
            OR EXISTS (
              SELECT 1 FROM community_activities ca JOIN app_users activity_author ON activity_author.id = ca.user_id
              WHERE ca.id = n.entity_id
                AND (activity_author.profile_visibility = 'public'
                  OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = activity_author.id))
                AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
                  (b.blocker_id = ${user.id} AND b.blocked_id = activity_author.id) OR
                  (b.blocker_id = activity_author.id AND b.blocked_id = ${user.id}))
            )
          )
          AND (
            n.entity_type IS DISTINCT FROM 'follow_request'
            OR EXISTS (SELECT 1 FROM follow_requests fr WHERE fr.id = n.entity_id AND fr.recipient_id = ${user.id} AND fr.status = 'pending')
          )
        ORDER BY n.created_at DESC, n.id DESC
        LIMIT ${limit + 1}
      `,
      sql`SELECT count(*)::integer AS unread_count
        FROM notifications n
        WHERE n.recipient_id = ${user.id} AND n.read_at IS NULL
          AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
            (b.blocker_id = ${user.id} AND b.blocked_id = n.actor_id) OR
            (b.blocker_id = n.actor_id AND b.blocked_id = ${user.id}))
          AND (
            n.entity_type IS DISTINCT FROM 'post'
            OR EXISTS (
              SELECT 1 FROM community_posts p JOIN app_users author ON author.id = p.user_id
              WHERE p.id = n.entity_id
                AND (author.profile_visibility = 'public' OR author.id = ${user.id}
                  OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = author.id))
                AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
                  (b.blocker_id = ${user.id} AND b.blocked_id = author.id) OR
                  (b.blocker_id = author.id AND b.blocked_id = ${user.id}))
            )
          )
          AND (
            n.entity_type IS DISTINCT FROM 'activity'
            OR EXISTS (
              SELECT 1 FROM community_activities ca JOIN app_users activity_author ON activity_author.id = ca.user_id
              WHERE ca.id = n.entity_id
                AND (activity_author.profile_visibility = 'public'
                  OR EXISTS (SELECT 1 FROM user_follows f WHERE f.follower_id = ${user.id} AND f.followed_id = activity_author.id))
                AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
                  (b.blocker_id = ${user.id} AND b.blocked_id = activity_author.id) OR
                  (b.blocker_id = activity_author.id AND b.blocked_id = ${user.id}))
            )
          )
          AND (
            n.entity_type IS DISTINCT FROM 'follow_request'
            OR EXISTS (SELECT 1 FROM follow_requests fr WHERE fr.id = n.entity_id AND fr.recipient_id = ${user.id} AND fr.status = 'pending')
          )`,
    ])
    const hasMore = rows.length > limit
    const page = rows.slice(0, limit)
    const last = page[page.length - 1]
    sendJson(res, 200, {
      notifications: page.map(row => ({
        id: row.id, type: row.type, entityType: row.entityType, entityId: row.entityId,
        readAt: row.readAt, createdAt: row.createdAt,
        actor: {
          name: row.actorName,
          handle: row.actorUsername.startsWith('@') ? row.actorUsername : '@' + row.actorUsername,
          avatarUrl: row.actorAvatarUrl || '',
        },
      })),
      unreadCount: Number(counts[0]?.unread_count || 0),
      nextCursor: hasMore && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null,
    })
  } catch (error) {
    if (error.code === '42P01') {
      sendJson(res, 503, { error: 'Community Release 2 database setup is not complete yet. Please try again shortly.' })
      return
    }
    handleApiError(res, error)
  }
}
