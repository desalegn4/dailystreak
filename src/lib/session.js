export const DEFAULT_SESSION_DURATION_MS = 4 * 60 * 60 * 1000

export function getDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getRemainingMs(session, now = Date.now()) {
  return Math.max(0, session.endsAt - now)
}

export function formatCountdown(milliseconds) {
  const totalSeconds = Math.ceil(milliseconds / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':')
}

export function completeSessionProgress(profile, challenge, todayKey) {
  const dailyAlreadyRecorded = profile.checkedInOn
    ? profile.checkedInOn === todayKey
    : Boolean(profile.checkedInToday)
  const challengeAlreadyRecorded = challenge.checkedInOn === todayKey
  const dailyXp = dailyAlreadyRecorded ? 0 : 25
  const challengeXp = challengeAlreadyRecorded || challenge.completed ? 0 : 15
  const duration = Number(challenge.duration.split(' ')[0])
  const progress = challengeAlreadyRecorded || challenge.completed
    ? challenge.progress
    : Math.min(duration, challenge.progress + 1)
  const completedNow = progress === duration && !challenge.completed
  const completionXp = completedNow ? challenge.reward : 0
  const xpEarned = dailyXp + challengeXp + completionXp
  const nextXp = profile.xp + xpEarned
  const streak = profile.streak + (dailyAlreadyRecorded ? 0 : 1)

  return {
    xpEarned,
    completedNow,
    challengeProgress: progress,
    profile: {
      ...profile,
      xp: nextXp,
      level: Math.max(profile.level, Math.floor(nextXp / 250) + 3),
      streak,
      bestStreak: Math.max(profile.bestStreak || 0, streak),
      checkinCount: (profile.checkinCount || 0) + (dailyAlreadyRecorded ? 0 : 1),
      checkedInToday: true,
      checkedInOn: todayKey,
    },
  }
}
