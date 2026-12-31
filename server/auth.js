import { randomUUID } from 'node:crypto'
import { ApiError } from './http.js'
import { getDb } from './db.js'
import { getSupabaseAuthConfig, supabaseAuth } from './supabase.js'

const accessCookie = 'dailystreak_access'
const refreshCookie = 'dailystreak_refresh'

export function getCookie(req, name) {
  const cookieHeader = req.headers.cookie || ''
  for (const part of cookieHeader.split(';')) {
    const [key, ...value] = part.trim().split('=')
    if (key === name) {
      try {
        return decodeURIComponent(value.join('='))
      } catch {
        return null
      }
    }
  }
  return null
}

function cookieOptions(maxAge) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`
}

export function setAuthCookies(res, session) {
  const accessMaxAge = Math.max(60, Math.min(Number(session.expires_in) || 3600, 3600))
  res.setHeader('Set-Cookie', [
    `${accessCookie}=${encodeURIComponent(session.access_token)}; ${cookieOptions(accessMaxAge)}`,
    `${refreshCookie}=${encodeURIComponent(session.refresh_token)}; ${cookieOptions(30 * 86400)}`,
  ])
}

export function clearAuthCookies(res) {
  res.setHeader('Set-Cookie', [
    `${accessCookie}=; ${cookieOptions(0)}`,
    `${refreshCookie}=; ${cookieOptions(0)}`,
  ])
}

export function getAccessToken(req) {
  return req.supabaseAccessToken || getCookie(req, accessCookie)
}

export async function syncAuthUser(authUser) {
  const email = typeof authUser.email === 'string' ? authUser.email.toLowerCase() : ''
  if (!email || typeof authUser.id !== 'string') throw new ApiError(401, 'Your Supabase account is missing a valid email address.')

  const metadata = authUser.user_metadata || {}
  const candidateName = metadata.full_name || metadata.name || email.split('@')[0]
  const name = String(candidateName).trim().slice(0, 50)
  const safeName = name.length >= 2 ? name : 'DailyStreak Member'
  const prefix = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16) || 'member'
  const username = `${prefix}_${authUser.id.replaceAll('-', '').slice(0, 7)}`
  const sql = getDb()

  let [localUser] = await sql`
    SELECT id FROM app_users WHERE auth_provider_id = ${authUser.id}::uuid
  `
  if (!localUser) {
    ;[localUser] = await sql`
      SELECT id FROM app_users WHERE lower(email) = ${email} AND auth_provider_id IS NULL
    `
  }

  if (localUser) {
    await sql`
      UPDATE app_users
      SET auth_provider_id = ${authUser.id}::uuid,
          email = ${email}
      WHERE id = ${localUser.id}
    `
  } else {
    const id = randomUUID()
    await sql`
      INSERT INTO app_users (id, name, username, email, auth_provider_id, avatar_url)
      VALUES (${id}, ${safeName}, ${username}, ${email}, ${authUser.id}::uuid, ${typeof metadata.avatar_url === 'string' && /^https:\/\//.test(metadata.avatar_url) ? metadata.avatar_url : null})
    `
    localUser = { id }
  }

  await sql`
    INSERT INTO user_progress (user_id)
    VALUES (${localUser.id})
    ON CONFLICT (user_id) DO NOTHING
  `

  const [user] = await sql`
    SELECT
      u.id,
      u.name,
      u.username,
      u.email,
      u.created_at,
      to_jsonb(u)->>'profile_bio' AS profile_bio,
      to_jsonb(u)->>'profile_visibility' AS profile_visibility,
      to_jsonb(u)->>'avatar_url' AS avatar_url,
      p.total_xp AS xp,
      CASE WHEN p.last_checkin_on >= current_date - 1 THEN p.streak ELSE 0 END AS streak,
      p.best_streak,
      p.last_checkin_on::text AS last_checkin_on,
      (p.last_checkin_on = current_date) AS checked_in_today,
      (SELECT count(*)::integer FROM daily_checkins d WHERE d.user_id = u.id) AS checkin_count
    FROM app_users u
    JOIN user_progress p ON p.user_id = u.id
    WHERE u.id = ${localUser.id}
  `
  return user
}

export async function currentUser(req, res) {
  let token = getCookie(req, accessCookie)
  const refreshToken = getCookie(req, refreshCookie)
  if (!token && !refreshToken) return null

  getSupabaseAuthConfig()
  let authUser
  if (token) {
    try {
      authUser = await supabaseAuth('/auth/v1/user', { token })
    } catch (error) {
      if (![400, 401, 403].includes(error.status)) throw error
    }
  }

  if (!authUser && refreshToken) {
    try {
      const session = await supabaseAuth('/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        body: { refresh_token: refreshToken },
      })
      setAuthCookies(res, session)
      token = session.access_token
      authUser = session.user
    } catch (error) {
      if (![400, 401, 403].includes(error.status)) throw error
      clearAuthCookies(res)
      return null
    }
  }

  if (!authUser) {
    clearAuthCookies(res)
    return null
  }
  req.supabaseAccessToken = token
  return syncAuthUser(authUser)
}

export async function requireUser(req, res) {
  const user = await currentUser(req, res)
  if (!user) throw new ApiError(401, 'Please sign in to continue.')
  return user
}

export async function revokeSession(req) {
  const token = getAccessToken(req)
  if (!token) return
  try {
    await supabaseAuth('/auth/v1/logout', { method: 'POST', token })
  } catch (error) {
    if (error.status !== 400 && error.status !== 401) throw error
  }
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
    checkedInOn: user.last_checkin_on || null,
    avatar: user.name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
    bio: user.profile_bio || '',
    visibility: user.profile_visibility || 'private',
    avatarUrl: user.avatar_url || '',
    createdAt: user.created_at || null,
  }
}
