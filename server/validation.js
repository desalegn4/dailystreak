import { ApiError } from './http.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const usernamePattern = /^[a-z0-9_]{3,24}$/
const categories = new Set(['Coding', 'Reading', 'Fitness', 'Meditation', 'Wellness'])
const durations = new Set([7, 14, 21, 30])

export function validateRegistration(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (name.length < 2 || name.length > 50) throw new ApiError(400, 'Name must be between 2 and 50 characters.')
  if (email.length > 254 || !emailPattern.test(email)) throw new ApiError(400, 'Enter a valid email address.')
  if (password.length < 12 || password.length > 128) {
    throw new ApiError(400, 'Password must be between 12 and 128 characters.')
  }

  return { name, email, password }
}

export function validateLogin(body) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (!emailPattern.test(email) || password.length < 1 || password.length > 128) {
    throw new ApiError(400, 'Enter your email and password.')
  }
  return { email, password }
}

export function validateProfile(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const rawUsername = typeof body.username === 'string' ? body.username.trim().replace(/^@/, '').toLowerCase() : ''
  if (name.length < 2 || name.length > 50) throw new ApiError(400, 'Name must be between 2 and 50 characters.')
  if (!usernamePattern.test(rawUsername)) {
    throw new ApiError(400, 'Username must be 3–24 characters using letters, numbers, or underscores.')
  }
  return { name, username: rawUsername }
}

export function validateChallenge(body) {
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const detail = typeof body.detail === 'string' ? body.detail.trim() : ''
  const category = typeof body.category === 'string' ? body.category : ''
  const durationDays = Number(body.durationDays)

  if (!title || title.length > 48) throw new ApiError(400, 'Challenge name must be 1–48 characters.')
  if (!categories.has(category)) throw new ApiError(400, 'Choose a supported challenge category.')
  if (!durations.has(durationDays)) throw new ApiError(400, 'Choose a challenge length from 7 to 30 days.')
  if (detail.length > 100) throw new ApiError(400, 'Challenge details must be 100 characters or fewer.')

  return { title, detail: detail || `A little progress on ${title.toLowerCase()} every day.`, category, durationDays }
}

export function validateCheckin(body) {
  const challengeId = body.challengeId === null || body.challengeId === undefined || body.challengeId === ''
    ? null
    : String(body.challengeId)
  const note = typeof body.note === 'string' ? body.note.trim() : ''
  if (challengeId && challengeId.length > 64) throw new ApiError(400, 'Challenge id is invalid.')
  if (note.length > 180) throw new ApiError(400, 'Check-in note must be 180 characters or fewer.')
  return { challengeId, note }
}
