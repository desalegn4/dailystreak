import { requireUser } from '../server/auth.js'
import { getDb } from '../server/db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson } from '../server/http.js'
import { validateCheckin } from '../server/validation.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return

  try {
    assertSameOrigin(req)
    const user = await requireUser(req)
    const { challengeId, note } = validateCheckin(await readJson(req))
    const sql = getDb()
    const [row] = await sql`
      SELECT record_daily_checkin(${user.id}::uuid, ${challengeId}, ${note}) AS result
    `
    sendJson(res, 200, row.result)
  } catch (error) {
    if (error.code === 'P0002') {
      sendJson(res, 400, { error: 'Join that challenge before checking in.' })
      return
    }
    handleApiError(res, error)
  }
}
