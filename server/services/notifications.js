import { getDb } from '../db.js'
import { ApiError } from '../http.js'

export async function listNotifications(userId) {
  const sql = getDb()
  return sql`SELECT id, kind, message, created_at AS "createdAt", read_at AS "readAt"
    FROM app_notifications WHERE user_id = ${userId}
    ORDER BY created_at DESC LIMIT 100`
}

export async function readNotifications(userId, ids, all = false) {
  if (!all && (!Array.isArray(ids) || ids.length > 100 || ids.some(id => typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))) {
    throw new ApiError(400, 'Invalid notification IDs.')
  }
  const sql = getDb()
  if (all) await sql`UPDATE app_notifications SET read_at = COALESCE(read_at, now()) WHERE user_id = ${userId} AND read_at IS NULL`
  else if (ids.length) await sql`UPDATE app_notifications SET read_at = COALESCE(read_at, now()) WHERE user_id = ${userId} AND id = ANY(${ids}::uuid[])`
}
