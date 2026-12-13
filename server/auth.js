import { createHash, randomBytes } from 'node:crypto'
import { ApiError } from './http.js'
import { getDb } from './db.js'

const cookieName = 'dailystreak_session'
const sessionDays = 30

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

function getCookie(req, name) {
  const cookieHeader = req.headers.cookie || ''
  for (const part of cookieHeader.split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) return decodeURIComponent(value.join('='))
  }
  return null
}

export function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  res.setHeader(
    'Set-Cookie',
    `${cookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${sessionDays * 86400}${secure}`,
  )
}

export function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  res.setHeader('Set-Cookie', `${cookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`)
}

export async function createSession(res, userId) {
  const token = randomBytes(32).toString('base64url')
  const tokenHash = hashToken(token)
  const sql = getDb()
  await sql`
    INSERT INTO auth_sessions (token_hash, user_id, expires_at)
    VALUES (${tokenHash}, ${userId}, now() + interval '30 days')
  `
  setSessionCookie(res, token)
}

export async function currentUser(req) {
  const token = getCookie(req, cookieName)
  if (!token) return null

  const sql = getDb()
  const [user] = await sql`
    SELECT
      u.id,
      u.name,
      u.username,
      u.email,
      p.total_xp AS xp,
      p.streak,
      p.best_streak,
      p.last_checkin_on,
      (p.last_checkin_on = current_date) AS checked_in_today,
      (SELECT count(*)::integer FROM daily_checkins d WHERE d.user_id = u.id) AS checkin_count
    FROM auth_sessions s
    JOIN app_users u ON u.id = s.user_id
    JOIN user_progress p ON p.user_id = u.id
    WHERE s.token_hash = ${hashToken(token)}
      AND s.expires_at > now()
  `
  return user || null
}

export async function requireUser(req) {
  const user = await currentUser(req)
  if (!user) throw new ApiError(401, 'Please sign in to continue.')
  return user
}

export async function revokeSession(req) {
  const token = getCookie(req, cookieName)
  if (!token) return
  const sql = getDb()
  await sql`DELETE FROM auth_sessions WHERE token_hash = ${hashToken(token)}`
}

export function accountProfile(user) {
  return {
    name: user.name,
    username: user.username.startsWith('@') ? user.username : `@${user.username}`,
    email: user.email,
    level: Math.floor(Number(user.xp) / 250) + 1,
    xp: Number(user.xp),
    streak: Number(user.streak),
    bestStreak: Number(user.best_streak),
    checkinCount: Number(user.checkin_count || 0),
    checkedInToday: Boolean(user.checked_in_today),
    avatar: user.name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
  }
}
