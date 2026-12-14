import assert from 'node:assert/strict'
import test from 'node:test'
import {
  completeSessionProgress,
  DEFAULT_SESSION_DURATION_MS,
  formatCountdown,
  getDateKey,
  getRemainingMs,
} from './session.js'

test('session defaults to four hours and countdown never goes below zero', () => {
  const session = { endsAt: 14_400_000 }
  assert.equal(getRemainingMs(session, 0), DEFAULT_SESSION_DURATION_MS)
  assert.equal(getRemainingMs(session, 14_400_001), 0)
  assert.equal(formatCountdown(3_661_000), '01:01:01')
})

test('date keys use local calendar dates', () => {
  assert.equal(getDateKey(new Date(2026, 0, 9, 23, 59)), '2026-01-09')
})

test('completion awards streak once daily and advances the challenge once', () => {
  const profile = {
    xp: 100,
    level: 3,
    streak: 4,
    bestStreak: 6,
    checkinCount: 8,
    checkedInOn: '2026-01-08',
  }
  const challenge = {
    duration: '21 days',
    progress: 13,
    reward: 420,
    checkedInOn: null,
    completed: false,
  }

  const result = completeSessionProgress(profile, challenge, '2026-01-09')
  assert.equal(result.profile.streak, 5)
  assert.equal(result.profile.checkinCount, 9)
  assert.equal(result.challengeProgress, 14)
  assert.equal(result.xpEarned, 40)

  const secondSession = completeSessionProgress(
    result.profile,
    { ...challenge, progress: result.challengeProgress, checkedInOn: '2026-01-09' },
    '2026-01-09',
  )
  assert.equal(secondSession.profile.streak, 5)
  assert.equal(secondSession.profile.checkinCount, 9)
  assert.equal(secondSession.challengeProgress, 14)
  assert.equal(secondSession.xpEarned, 0)
})
