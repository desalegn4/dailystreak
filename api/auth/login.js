import { randomBytes, createHash } from 'node:crypto'
import { getDb } from '../../server/db.js'
import { accountProfile, setSessionCookie } from '../../server/auth.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson, ApiError } from '../../server/http.js'
import { createPasswordSalt, verifyPassword } from '../../server/passwords.js'
import { validateLogin } from '../../server/validation.js'

const dummyHash = '0'.repeat(128)

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return

  try {
    assertSameOrigin(req)
    const { email, password } = validateLogin(await readJson(req))
    const sql = getDb()
    const [user] = await sql`
      SELECT u.id, u.name, u.username, u.email, u.password_salt, u.password_hash,
        p.total_xp AS xp, p.streak, p.best_streak, p.last_checkin_on,
        (p.last_checkin_on = current_date) AS checked_in_today,
        (SELECT count(*)::integer FROM daily_checkins d WHERE d.user_id = u.id) AS checkin_count
      FROM app_users u
      JOIN user_progress p ON p.user_id = u.id
      WHERE u.email = ${email}
    `
    const salt = user?.password_salt || createPasswordSalt()
    const valid = await verifyPassword(password, salt, user?.password_hash || dummyHash)
    if (!user || !valid) throw new ApiError(401, 'Email or password is incorrect.')

    const token = randomBytes(32).toString('base64url')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    await sql`
      INSERT INTO auth_sessions (token_hash, user_id, expires_at)
      VALUES (${tokenHash}, ${user.id}, now() + interval '30 days')
    `

    setSessionCookie(res, token)
    sendJson(res, 200, { user: accountProfile(user) })
  } catch (error) {
    handleApiError(res, error)
  }
}
