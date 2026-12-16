import { accountProfile, setAuthCookies, syncAuthUser } from '../../auth.js'
import { supabaseAuth } from '../../supabase.js'
import { getDb } from '../../db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson } from '../../http.js'
import { validateLogin } from '../../validation.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return

  try {
    assertSameOrigin(req)
    const { email, password } = validateLogin(await readJson(req))
    const session = await supabaseAuth('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email, password },
    })
    const user = await syncAuthUser(session.user)
    const sql = getDb()
    await sql`
      INSERT INTO login_activity (user_id, activity_date)
      VALUES (${user.id}, current_date)
      ON CONFLICT (user_id, activity_date) DO NOTHING
    `
    setAuthCookies(res, session)
    sendJson(res, 200, { user: accountProfile(user) })
  } catch (error) {
    handleApiError(res, error)
  }
}
