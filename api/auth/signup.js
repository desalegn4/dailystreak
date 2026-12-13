import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { setSessionCookie } from '../../server/auth.js'
import { getDb } from '../../server/db.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson } from '../../server/http.js'
import { createPasswordSalt, hashPassword } from '../../server/passwords.js'
import { validateRegistration } from '../../server/validation.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return

  try {
    assertSameOrigin(req)
    const { name, email, password } = validateRegistration(await readJson(req))
    const userId = randomUUID()
    const salt = createPasswordSalt()
    const passwordHash = await hashPassword(password, salt)
    const usernameBase = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 17) || 'member'
    const username = `${usernameBase}_${userId.slice(0, 6)}`
    const token = randomBytes(32).toString('base64url')
    const tokenHash = createHash('sha256').update(token).digest('hex')
    const sql = getDb()

    const [user] = await sql`
      WITH created_user AS (
        INSERT INTO app_users (id, name, username, email, password_salt, password_hash)
        VALUES (${userId}, ${name}, ${username}, ${email}, ${salt}, ${passwordHash})
        ON CONFLICT (email) DO NOTHING
        RETURNING id, name, username, email
      ),
      created_progress AS (
        INSERT INTO user_progress (user_id)
        SELECT id FROM created_user
        RETURNING user_id
      ),
      created_session AS (
        INSERT INTO auth_sessions (token_hash, user_id, expires_at)
        SELECT ${tokenHash}, id, now() + interval '30 days'
        FROM created_user
        RETURNING user_id
      )
      SELECT u.id, u.name, u.username, u.email, 0 AS xp, 0 AS streak, 0 AS best_streak,
        false AS checked_in_today
      FROM created_user u
      JOIN created_progress p ON p.user_id = u.id
      JOIN created_session s ON s.user_id = u.id
    `

    if (!user) {
      sendJson(res, 409, { error: 'An account with that email already exists.' })
      return
    }

    setSessionCookie(res, token)
    sendJson(res, 201, { user })
  } catch (error) {
    handleApiError(res, error)
  }
}
