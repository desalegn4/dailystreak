export const initialProfile = {
  name: 'Desalegn Wale',
  username: '@desalegn4',
  email: 'goodtooti34@gmail.com',
  level: 12,
  xp: 2480,
  streak: 12,
  bestStreak: 18,
  checkinCount: 16,
  checkedInToday: false,
  avatar: 'DW',
}

export const initialChallenges = [
  { id: 'code', title: 'The Daily Builder', category: 'Coding', detail: 'Ship a little something every day.', duration: '21 days', reward: 420, progress: 12, color: 'lime', icon: '⌘', joined: true, completed: false },
  { id: 'read', title: 'Read, then rise', category: 'Reading', detail: 'Give your mind 20 quiet minutes.', duration: '14 days', reward: 280, progress: 8, color: 'purple', icon: '▤', joined: true, completed: false },
  { id: 'move', title: 'Move with meaning', category: 'Fitness', detail: 'Move your body for at least 30 min.', duration: '30 days', reward: 600, progress: 0, color: 'orange', icon: '↗', joined: false, completed: false },
  { id: 'breathe', title: 'Find your still', category: 'Meditation', detail: 'Make room for a mindful moment.', duration: '7 days', reward: 140, progress: 0, color: 'coral', icon: '✳', joined: false, completed: false },
  { id: 'wellness', title: 'Little acts of care', category: 'Wellness', detail: 'One kind thing for yourself, daily.', duration: '14 days', reward: 280, progress: 0, color: 'gold', icon: '♡', joined: false, completed: false },
]

export const initialAchievements = [
  { title: 'First Spark', icon: '✦', note: 'Your journey begins', unlocked: true, tone: 'gold' },
  { title: 'Week Warrior', icon: '🔥', note: '7-day streak', unlocked: true, tone: 'orange' },
  { title: 'Early Bird', icon: '☀', note: '5 morning check-ins', unlocked: true, tone: 'coral' },
  { title: 'Bookworm', icon: '▤', note: 'Read for 10 days', unlocked: true, tone: 'purple' },
  { title: 'Good Company', icon: '♧', note: 'Join a community', unlocked: true, tone: 'lime' },
  { title: '30-day legend', icon: '◈', note: 'Reach a 30-day streak', unlocked: false, tone: 'purple' },
  { title: 'Perfect month', icon: '✧', note: 'Check in every day', unlocked: false, tone: 'gold' },
  { title: 'Trailblazer', icon: '➶', note: 'Finish a challenge', unlocked: false, tone: 'orange' },
]

export const initialPosts = [
  { id: 1, name: 'Maya Chen', handle: '@mayamakes', avatar: 'MC', time: '18 min ago', text: 'Day 8 of showing up to write before the world wakes up. The words are finally starting to flow ☀️', challenge: 'The 6AM Pages', likes: 24, liked: false, comments: ['This is such a good reminder.'] },
  { id: 2, name: 'Ethan Brooks', handle: '@ethan.moves', avatar: 'EB', time: '1 hr ago', text: 'Took the long way home today. Turns out a little fresh air fixes more than I thought.', challenge: 'Move with meaning', likes: 18, liked: true, comments: [] },
  { id: 3, name: 'Amina Yusuf', handle: '@aminareads', avatar: 'AY', time: '3 hrs ago', text: 'Finished my first book of the month! Keeping the 20-minute promise to myself is working 📚', challenge: 'Read, then rise', likes: 32, liked: false, comments: ['What are you reading next?'] },
]

export const initialGroups = [
  { id: 1, name: 'The Morning Club', members: 128, topic: 'Mindful mornings', icon: '☀', joined: true },
  { id: 2, name: 'Build in Public', members: 86, topic: 'Creative practice', icon: '⌘', joined: true },
  { id: 3, name: 'Page Turners', members: 214, topic: 'Reading together', icon: '▤', joined: false },
  { id: 4, name: 'Gentle Movers', members: 64, topic: 'Movement & wellbeing', icon: '↗', joined: false },
]

export const leaderboard = [
  { name: 'Maya Chen', handle: '@mayamakes', xp: 3240, streak: 24, avatar: 'MC' },
  { name: 'Desalegn Wale', handle: '@desalegn4', xp: 2480, streak: 12, avatar: 'DW', you: true },
  { name: 'Amina Yusuf', handle: '@aminareads', xp: 2210, streak: 19, avatar: 'AY' },
  { name: 'Ethan Brooks', handle: '@ethan.moves', xp: 1940, streak: 9, avatar: 'EB' },
  { name: 'Jules Martin', handle: '@julesmakes', xp: 1680, streak: 16, avatar: 'JM' },
  { name: 'Priya Shah', handle: '@priyagrows', xp: 1410, streak: 7, avatar: 'PS' },
]
