import { ApiError } from './http.js'

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const usernamePattern = /^[a-z0-9_]{3,24}$/
const categories = new Set(['Coding', 'Reading', 'Fitness', 'Meditation', 'Wellness'])
const isValidDuration = (days) => Number.isInteger(days) && days >= 7 && days <= 365;

export function validateLogin(body) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (!emailPattern.test(email) || password.length < 1 || password.length > 128) {
    throw new ApiError(400, 'Enter your email and password.')
  }
  return { email, password }
}

export function validateNewPassword(body) {
  const password = typeof body.password === 'string' ? body.password : ''
  if (password.length < 8 || password.length > 128) {
    throw new ApiError(400, 'Choose a password between 8 and 128 characters.')
  }
  return password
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
  if (!isValidDuration(durationDays)) throw new ApiError(400, 'Choose a challenge length between 7 days and 1 year.')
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
