import { accountProfile, currentUser, requireUser } from '../server/auth.js'
import { getDb } from '../server/db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson } from '../server/http.js'
import { validateProfile } from '../server/validation.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['PATCH'])) return

  try {
    assertSameOrigin(req)
    const user = await requireUser(req, res)
    const { name, username } = validateProfile(await readJson(req))
    const sql = getDb()
    const [updated] = await sql`
      UPDATE app_users
      SET name = ${name}, username = ${username}
      WHERE id = ${user.id}
      RETURNING id
    `
    if (!updated) {
      sendJson(res, 404, { error: 'Account not found.' })
      return
    }

    const freshUser = await currentUser(req, res)
    sendJson(res, 200, { user: accountProfile(freshUser) })
  } catch (error) {
    if (error.code === '23505') {
      sendJson(res, 409, { error: 'That username is already in use.' })
      return
    }
    handleApiError(res, error)
  }
}
