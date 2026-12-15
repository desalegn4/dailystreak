import { requireUser } from '../auth.js'
import { getDb } from '../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../http.js'

function normalizeHandle(value) {
  return typeof value === 'string' ? value.trim().replace(/^@/, '').toLowerCase() : ''
}

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET', 'POST', 'DELETE'])) return

  try {
    const user = await requireUser(req, res)
    const sql = getDb()

    if (req.method === 'GET') {
      const rows = await sql`
        SELECT target.username
        FROM user_follows f
        JOIN app_users target ON target.id = f.followed_id
        WHERE f.follower_id = ${user.id}::uuid
        ORDER BY f.created_at DESC
      `
      sendJson(res, 200, { following: rows.map((row) => row.username.startsWith('@') ? row.username : `@${row.username}`) })
      return
    }

    assertSameOrigin(req)
    const body = await readJson(req)
    const handle = normalizeHandle(body.handle)
    if (!/^[a-z0-9_]{3,24}$/.test(handle)) throw new ApiError(400, 'Choose a valid username to follow.')

    const [target] = await sql`SELECT id FROM app_users WHERE lower(replace(username, '@', '')) = ${handle}`
    if (!target) throw new ApiError(404, 'That account could not be found.')
    if (target.id === user.id) throw new ApiError(400, 'You cannot follow your own account.')

    if (req.method === 'POST') {
      await sql`
        INSERT INTO user_follows (follower_id, followed_id)
        VALUES (${user.id}::uuid, ${target.id}::uuid)
        ON CONFLICT (follower_id, followed_id) DO NOTHING
      `
      sendJson(res, 200, { following: true, handle: `@${handle}` })
      return
    }

    await sql`
      DELETE FROM user_follows
      WHERE follower_id = ${user.id}::uuid AND followed_id = ${target.id}::uuid
    `
    sendJson(res, 200, { following: false, handle: `@${handle}` })
  } catch (error) {
    if (error.code === '42P01') {
      sendJson(res, 503, { error: 'Following is being set up. Please try again after the database update is applied.' })
      return
    }
    handleApiError(res, error)
  }
}
