import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowDownRight, ArrowRight, Award, BarChart3, Bell, BookOpen, Check, CheckCircle2,
  ChevronDown, ChevronRight, CircleHelp, Clock3, Compass, Flame, Flower2, Heart,
  Home, ImagePlus, LockKeyhole, LogIn, MessageCircle, MoreHorizontal, Plus, Search,
  Send, Settings2, ShieldCheck, Sparkles, Sprout, Star, Target, Trophy, Users,
  Zap, Menu, X, Crown, Medal, FlameKindling, CalendarDays, ArrowUpRight, CircleUserRound,
} from 'lucide-react'
import { usePersistedState } from './hooks/usePersistedState'
import { apiRequest } from './lib/api'
import Dialog from './components/Dialog'
import NotFound from './pages/NotFound'
import {
  initialAchievements, initialChallenges, initialGroups, initialPosts, initialProfile, leaderboard,
} from './data/mockData'

const navigation = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'challenges', label: 'Challenges', icon: Target },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'groups', label: 'Groups', icon: Sprout },
]

const spring = { type: 'spring', stiffness: 280, damping: 26 }
const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const transition = reducedMotion ? { duration: 0 } : spring

function Avatar({ initials, size = 'normal', tone = 'lime' }) {
  return <span className={`avatar avatar-${tone} avatar-${size}`} aria-hidden="true">{initials}</span>
}

function ProgressRing({ value = 75, size = 58, stroke = 5, color = '#F97316' }) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  return (
    <svg className="progress-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${value}% complete`}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#eee9dc" strokeWidth={stroke} />
      <motion.circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={circumference} initial={{ strokeDashoffset: circumference }} animate={{ strokeDashoffset: circumference * (1 - value / 100) }} transition={{ duration: reducedMotion ? 0 : .8, ease: 'easeOut' }} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
    </svg>
  )
}

function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(onDismiss, 3300)
    return () => window.clearTimeout(timer)
  }, [toast, onDismiss])
  return (
    <AnimatePresence>
      {toast && <motion.div className="toast" role="status" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={transition}>
        <span className="toast-icon"><Check size={18} /></span><span>{toast}</span><button aria-label="Dismiss notification" onClick={onDismiss}><X size={15} /></button>
      </motion.div>}
    </AnimatePresence>
  )
}

function SectionTitle({ eyebrow, title, action, onAction }) {
  return <div className="section-title"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2 className="font-display">{title}</h2></div>{action && <button className="text-button" onClick={onAction}>{action}<ArrowRight size={15} /></button>}</div>
}

function ChallengeCard({ challenge, onOpen, onJoin }) {
  const progress = Math.min(100, Math.round(challenge.progress / (challenge.duration === '7 days' ? 7 : challenge.duration === '14 days' ? 14 : challenge.duration === '21 days' ? 21 : 30) * 100))
  return (
    <motion.article className={`challenge-card challenge-${challenge.color}`} whileHover={reducedMotion ? undefined : { y: -3 }} transition={transition}>
      <button className="challenge-main" onClick={() => onOpen(challenge)} aria-label={`View ${challenge.title} details`}>
        <div className="challenge-card-top"><span className="challenge-symbol">{challenge.icon}</span><span className="category-chip">{challenge.category}</span><span className="challenge-menu"><MoreHorizontal size={19} /></span></div>
        <h3 className="font-display">{challenge.title}</h3>
        <p>{challenge.detail}</p>
        <div className="challenge-progress-line"><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><span>{challenge.joined ? `${challenge.progress}/${challenge.duration.split(' ')[0]} days` : challenge.duration}</span></div>
      </button>
      <div className="challenge-card-footer"><span className="reward-label"><Sparkles size={14} />+{challenge.reward} XP</span>{challenge.joined ? <button className="mini-arrow" onClick={() => onOpen(challenge)} aria-label={`Open ${challenge.title}`}><ArrowUpRight size={16} /></button> : <button className="join-mini" onClick={() => onJoin(challenge)}>Join challenge</button>}</div>
    </motion.article>
  )
}

export default function App() {
  const [profile, setProfile] = usePersistedState('dailystreak-profile', initialProfile)
  const [challenges, setChallenges] = usePersistedState('dailystreak-challenges', initialChallenges)
  const [posts, setPosts] = usePersistedState('dailystreak-posts', initialPosts)
  const [groups, setGroups] = usePersistedState('dailystreak-groups', initialGroups)
  const [achievements, setAchievements] = usePersistedState('dailystreak-achievements', initialAchievements)
  const [proofNotes, setProofNotes] = usePersistedState('dailystreak-proof-notes', [])
  const [following, setFollowing] = usePersistedState('dailystreak-following', ['@mayamakes', '@aminareads'])
  const [signedIn, setSignedIn] = useState(false)
  const [backendStatus, setBackendStatus] = useState('checking')
  const [authError, setAuthError] = useState('')
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [view, setView] = useState(() => window.location.pathname === '/' ? 'dashboard' : 'not-found')
  const [toast, setToast] = useState('')
  const [dialog, setDialog] = useState('')
  const [activeChallenge, setActiveChallenge] = useState(null)
  const [pendingGroup, setPendingGroup] = useState(null)
  const [filter, setFilter] = useState('All')
  const [leaderboardTab, setLeaderboardTab] = useState('Weekly')
  const [league, setLeague] = useState('Sunstone')
  const [commentInputs, setCommentInputs] = useState({})
  const [proof, setProof] = useState('')
  const [proofImage, setProofImage] = useState('')
  const [search, setSearch] = useState('')
  const [loadingChallenges, setLoadingChallenges] = useState(false)
  const [newChallenge, setNewChallenge] = useState({ title: '', category: 'Wellness', detail: '', duration: '14 days' })
  const [newGroup, setNewGroup] = useState({ name: '', topic: '' })
  const [authMode, setAuthMode] = useState('sign-in')

  const notify = (message) => setToast(message)
  const closeDialog = () => { setDialog(''); setProof(''); setProofImage('') }
  const todayKey = new Date().toISOString().slice(0, 10)
  const todayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()).toUpperCase()
  const refreshAccount = async () => {
    const data = await apiRequest('/api/progress')
    setProfile(data.profile)
    setChallenges(data.challenges)
    setProofNotes(data.challenges.filter((item) => item.proofNote).map((item) => ({
      id: `${item.id}-${item.checkedInOn || 'previous'}`,
      challengeId: item.id,
      date: item.checkedInOn,
      note: item.proofNote,
    })))
    setSignedIn(true)
  }

  useEffect(() => {
    let active = true
    apiRequest('/api/health')
      .then(() => apiRequest('/api/auth/me'))
      .then(async ({ user }) => {
        if (!active) return
        setBackendStatus('ready')
        if (user) await refreshAccount()
      })
      .catch(() => {
        if (active) setBackendStatus('unavailable')
      })
      .finally(() => {
        if (active) setBackendStatus((current) => current === 'checking' ? 'unavailable' : current)
      })
    if (profile.checkedInOn && profile.checkedInOn !== todayKey) {
      setProfile((current) => ({ ...current, checkedInToday: false, checkedInOn: todayKey }))
    }
    if (challenges.some((item) => item.checkedInOn && item.checkedInOn !== todayKey)) {
      setChallenges((current) => current.map((item) => item.checkedInOn && item.checkedInOn !== todayKey ? { ...item, checkedInOn: undefined } : item))
    }
    return () => { active = false }
  }, [])
  const openChallenge = (challenge) => { setActiveChallenge(challenge); setDialog('challenge') }
  const joinChallenge = async (item) => {
    if (signedIn) {
      try {
        await apiRequest('/api/challenges/join', { method: 'POST', body: { challengeId: item.id } })
        await refreshAccount()
        const joinedChallenge = { ...item, joined: true }
        setActiveChallenge(joinedChallenge)
        setDialog('challenge')
        notify(`You're in! ${item.title} added to your path.`)
      } catch (error) {
        notify(error.message)
      }
      return
    }
    setChallenges((current) => current.map((challenge) => challenge.id === item.id ? { ...challenge, joined: true } : challenge))
    setActiveChallenge({ ...item, joined: true })
    setDialog('challenge')
    notify(`You're in! ${item.title} added to your path.`)
  }
  const checkIn = async (challengeId = null) => {
    if (profile.checkedInToday && !challengeId) { notify("You've already checked in today. Keep that streak glowing!"); closeDialog(); return }
    if (challengeId && challenges.some((item) => item.id === challengeId && item.checkedInOn === todayKey)) {
      notify("You've already checked in for this challenge today.")
      closeDialog()
      return
    }
    if (signedIn) {
      try {
        const result = await apiRequest('/api/checkins', {
          method: 'POST',
          body: { challengeId, note: proof.trim() },
        })
        await refreshAccount()
        if (proof.trim()) {
          setProofNotes((current) => [...current, {
            id: Date.now(),
            date: todayKey,
            challengeId,
            note: proof.trim(),
          }])
        }
        if (result.challengeCompletedNow) {
          setAchievements((badges) => badges.map((badge) => badge.title === 'Trailblazer' ? { ...badge, unlocked: true } : badge))
        }
        closeDialog()
        if (result.xpAwarded === 0) {
          notify("You've already checked in for this challenge today.")
        } else if (result.challengeCompletedNow) {
          notify(`Challenge complete! +${result.xpAwarded} XP unlocked 🎉`)
        } else {
          notify(`Check-in saved! +${result.xpAwarded} XP earned.`)
        }
      } catch (error) {
        notify(error.message)
      }
      return
    }
    if (proof.trim() || proofImage) {
      setProofNotes((current) => [...current, {
        id: Date.now(),
        date: todayKey,
        challengeId,
        note: proof.trim(),
        imageAdded: Boolean(proofImage),
      }])
    }
    const dailyAward = profile.checkedInToday ? 0 : 25
    const nextXp = profile.xp + dailyAward + (challengeId ? 15 : 0)
    const nextLevel = Math.floor(nextXp / 250) + 3
    setProfile((current) => ({ ...current, xp: nextXp, level: Math.max(current.level, nextLevel), streak: current.streak + (current.checkedInOn === todayKey ? 0 : 1), checkedInToday: true, checkedInOn: todayKey }))
    if (challengeId) {
      setChallenges((current) => current.map((item) => {
        if (item.id !== challengeId) return item
        const total = Number(item.duration.split(' ')[0])
        const progress = Math.min(total, item.progress + 1)
        if (progress === total && !item.completed) {
          setTimeout(() => notify(`Challenge complete! +${item.reward} XP unlocked 🎉`), 450)
          setProfile((user) => ({ ...user, xp: user.xp + item.reward }))
          setAchievements((badges) => badges.map((badge) => badge.title === 'Trailblazer' ? { ...badge, unlocked: true } : badge))
          return { ...item, progress, completed: true, checkedInOn: todayKey }
        }
        return { ...item, progress, checkedInOn: todayKey }
      }))
    }
    closeDialog()
    notify(challengeId ? 'Check-in saved! +40 XP earned.' : 'Daily check-in complete! +25 XP earned.')
  }
  const addChallenge = async (event) => {
    event.preventDefault()
    const title = newChallenge.title.trim()
    if (!title) return
    setFormError('')
    if (signedIn) {
      try {
        await apiRequest('/api/challenges', {
          method: 'POST',
          body: {
            title,
            category: newChallenge.category,
            detail: newChallenge.detail.trim(),
            durationDays: Number(newChallenge.duration.split(' ')[0]),
          },
        })
        await refreshAccount()
        setNewChallenge({ title: '', category: 'Wellness', detail: '', duration: '14 days' })
        closeDialog()
        setView('challenges')
        notify('Your challenge is ready. Let’s make it stick!')
      } catch (error) {
        setFormError(error.message)
      }
      return
    }
    const item = { id: `custom-${Date.now()}`, title, category: newChallenge.category, detail: newChallenge.detail.trim() || `A little progress on ${title.toLowerCase()} every day.`, duration: newChallenge.duration, reward: Number(newChallenge.duration.split(' ')[0]) * 20, progress: 0, color: 'lime', icon: '✦', joined: true, completed: false }
    setChallenges((current) => [item, ...current])
    setNewChallenge({ title: '', category: 'Wellness', detail: '', duration: '14 days' })
    closeDialog()
    setView('challenges')
    notify('Your challenge is ready. Let’s make it stick!')
  }
  const addGroup = (event) => {
    event.preventDefault()
    if (!newGroup.name.trim()) return
    setGroups((current) => [...current, { id: Date.now(), name: newGroup.name.trim(), members: 1, topic: newGroup.topic.trim() || 'Good habits, together', icon: '✦', joined: true }])
    setNewGroup({ name: '', topic: '' })
    closeDialog()
    notify('Your new group is ready to grow.')
  }
  const filteredChallenges = challenges.filter((item) => (filter === 'All' || item.category === filter) && item.title.toLowerCase().includes(search.toLowerCase()))
  const changeFilter = (category) => {
    setFilter(category)
    setLoadingChallenges(true)
    window.setTimeout(() => setLoadingChallenges(false), 260)
  }
  const handleSignOut = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })
      setSignedIn(false)
      setProfile(initialProfile)
      setChallenges(initialChallenges)
      setProofNotes([])
      notify('You’re signed out. See you soon!')
    } catch (error) {
      notify(error.message)
    }
  }
  const handleAuthSubmit = async (event) => {
    event.preventDefault()
    setAuthError('')
    setAuthSubmitting(true)
    const form = event.currentTarget
    const isSignUp = authMode === 'sign-up'
    try {
      await apiRequest(isSignUp ? '/api/auth/signup' : '/api/auth/login', {
        method: 'POST',
        body: {
          ...(isSignUp ? { name: form.elements.name.value } : {}),
          email: form.elements.email.value,
          password: form.elements.password.value,
        },
      })
      await refreshAccount()
      closeDialog()
      notify(isSignUp ? 'Your account is ready. Welcome!' : 'You’re signed in.')
    } catch (error) {
      setAuthError(error.message)
      if (/not configured|not available on this deployment|could not reach/i.test(error.message)) setBackendStatus('unavailable')
    } finally {
      setAuthSubmitting(false)
    }
  }
  const handleProfileSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const form = event.currentTarget
    const name = form.elements.name.value.trim() || profile.name
    const usernameValue = form.elements.username.value.trim() || profile.username
    const username = usernameValue.startsWith('@') ? usernameValue : `@${usernameValue}`

    if (signedIn) {
      try {
        const { user } = await apiRequest('/api/profile', {
          method: 'PATCH',
          body: { name, username },
        })
        setProfile((current) => ({ ...current, ...user }))
        closeDialog()
        notify('Profile updated.')
      } catch (error) {
        setFormError(error.message)
      }
      return
    }

    setProfile((current) => ({ ...current, name, username, email: form.elements.email.value.trim() || current.email }))
    closeDialog()
    notify('Profile updated.')
  }
  const pageTitle = navigation.find((item) => item.id === view)?.label || (view === 'profile' ? 'Your profile' : 'Not found')

  function renderDashboard() {
    const joined = challenges.filter((item) => item.joined)
    const featured = joined[0]
    const todayIndex = (new Date().getDay() + 6) % 7
    return <>
      {!signedIn && <div className="demo-banner"><span><Sparkles size={16} /><strong>Sample data</strong><small>Sign in to save your profile and progress to Neon.</small></span><button onClick={() => { setAuthMode('sign-up'); setAuthError(''); setDialog('auth') }}>Create account <ArrowRight size={14} /></button></div>}
      <div className="welcome-row">
        <div><p className="date-line">{todayLabel} <span>·</span> YOUR DAY, YOUR PACE</p><h1 className="font-display">Good morning, {profile.name.split(' ')[0]} <span className="wave">✦</span></h1><p className="welcome-copy">Small steps, big energy. Let's make today count.</p></div>
        <button className="checkin-top-button" onClick={() => { setDialog('checkin'); setProof('') }}><span className="checkin-button-spark"><Sparkles size={17} /></span><span><strong>{profile.checkedInToday ? 'Checked in today' : 'Daily check-in'}</strong><small>{profile.checkedInToday ? 'Come back tomorrow for more XP' : 'Take a moment for yourself'}</small></span><ArrowRight size={17} /></button>
      </div>
      <div className="dashboard-grid">
        <section className="streak-card">
          <div className="streak-head"><div><span className="eyebrow">YOUR MOMENTUM</span><h2 className="font-display">On a roll <span>🔥</span></h2></div><button className="icon-btn subtle" aria-label="Streak details" onClick={() => setView('profile')}><ArrowUpRight size={17} /></button></div>
          <div className="streak-value-row"><div className="streak-count">{profile.streak}<span>days</span></div><div className="streak-caption"><strong>Your longest is {profile.bestStreak || profile.streak} days</strong><span>{profile.bestStreak > profile.streak ? `Just ${profile.bestStreak - profile.streak} more days to match it!` : 'You’re setting a new best!'}</span></div></div>
          <div className="week-strip">{['M','T','W','T','F','S','S'].map((day, i) => { const complete = i < todayIndex; const today = i === todayIndex; return <div className={`week-day ${complete ? 'week-done' : ''} ${today ? 'week-today' : ''}`} key={`${day}-${i}`}><span>{day}</span><b>{complete ? <Check size={14} /> : today ? <Flame size={14} /> : '·'}</b></div> })}</div>
          <div className="streak-foot"><span><span className="legend-dot done-dot" /> Checked in</span><span><span className="legend-dot today-dot" /> Today</span><span><span className="legend-dot next-dot" /> Up next</span></div>
        </section>
        <section className="xp-card">
          <div className="xp-card-top"><div><span className="eyebrow">YOUR JOURNEY</span><h2 className="font-display">Level {profile.level}</h2></div><div className="level-icon"><Zap size={21} fill="currentColor" /></div></div>
          <div className="xp-bar-wrap"><div className="xp-bar"><motion.span initial={{ width: 0 }} animate={{ width: `${Math.min(100, (profile.xp % 250) / 250 * 100)}%` }} transition={{ duration: reducedMotion ? 0 : .8 }} /></div><div className="xp-numbers"><strong>{profile.xp.toLocaleString()} XP</strong><span>{250 - (profile.xp % 250)} XP to level {profile.level + 1}</span></div></div>
          <div className="xp-divider" />
          <div className="xp-bottom"><span className="xp-coin"><Sparkles size={15} /></span><span>Every small win adds up.</span><button onClick={() => setView('profile')}>See progress <ArrowRight size={14} /></button></div>
        </section>
      </div>
      <section className="section-block path-block">
        <SectionTitle eyebrow="ONE DAY AT A TIME" title="Your challenge path" action="Explore all" onAction={() => setView('challenges')} />
        <div className="path-card">
          <div className="path-heading"><div><span className="path-pill"><span /> IN PROGRESS</span><h3 className="font-display">{featured?.title || 'Your next big thing'}</h3><p>{featured?.detail || 'Pick a challenge and start building your rhythm.'}</p></div><div className="path-progress-wrap"><ProgressRing value={featured ? Math.round(featured.progress / Number(featured.duration.split(' ')[0]) * 100) : 0} size={68} color="#A3E635" /><span>{featured ? `${featured.progress}/${featured.duration.split(' ')[0]}` : '0/0'}</span></div></div>
          <div className="path-nodes">
            {[0,1,2,3,4,5,6].map((index) => {
              const day = Math.max(1, (featured?.progress || 0) - 3) + index
              const isDone = day <= (featured?.progress || 0)
              const isActive = day === (featured?.progress || 0) + 1
              const locked = day > (featured?.progress || 0) + 1
              return <button key={day} className={`path-node ${isDone ? 'node-done' : ''} ${isActive ? 'node-active' : ''} ${locked ? 'node-locked' : ''}`} onClick={() => isActive ? (featured ? openChallenge(featured) : setView('challenges')) : locked ? notify('Keep your daily rhythm to unlock the next step!') : featured && openChallenge(featured)} aria-label={`${isDone ? 'Completed' : isActive ? 'Current' : 'Locked'} day ${day}`}><span className="node-circle">{isDone ? <Check size={15} /> : locked ? <LockKeyhole size={13} /> : <Sparkles size={14} />}</span><small>{day === 1 ? 'Start' : `Day ${day}`}</small></button>
            })}
            <span className="path-line" />
          </div>
          <div className="path-bottom"><span><Flame size={15} /> {featured ? `${featured.progress} days of showing up` : 'Your next streak starts here'}</span><button onClick={() => featured ? openChallenge(featured) : setView('challenges')}>{featured ? 'View challenge' : 'Find a challenge'} <ArrowRight size={14} /></button></div>
        </div>
      </section>
      <section className="section-block challenge-preview-block">
        <SectionTitle eyebrow="GROW AT YOUR OWN PACE" title="Made for your goals" action="Browse challenges" onAction={() => setView('challenges')} />
        <div className="challenge-grid">{challenges.slice(0, 3).map((item) => <ChallengeCard challenge={item} key={item.id} onOpen={openChallenge} onJoin={joinChallenge} />)}</div>
      </section>
      <section className="section-block community-preview">
        <div className="community-callout"><div className="community-art"><span>✿</span><span>✦</span><span>·</span></div><div><span className="eyebrow">BETTER TOGETHER</span><h2 className="font-display">Your people are cheering you on</h2><p>Share a small win or celebrate someone else's progress.</p></div><button className="button-dark" onClick={() => setView('community')}>Visit community <ArrowRight size={16} /></button></div>
      </section>
    </>
  }

  function renderChallenges() {
    const categories = ['All', 'Coding', 'Reading', 'Fitness', 'Meditation', 'Wellness']
    return <><div className="page-intro-row"><div><span className="eyebrow">MAKE SPACE FOR WHAT MATTERS</span><h1 className="font-display">Find your next challenge</h1><p>Good habits are easier when you start small and show up together.</p></div><button className="button-lime" onClick={() => setDialog('create-challenge')}><Plus size={17} /> Create challenge</button></div>
      <div className="filter-toolbar"><div className="filter-tabs" role="tablist" aria-label="Filter challenges">{categories.map((category) => <button key={category} role="tab" aria-selected={filter === category} className={filter === category ? 'filter-active' : ''} onClick={() => changeFilter(category)}>{category}</button>)}</div><label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a challenge" aria-label="Search challenges" /></label></div>
      {loadingChallenges ? <div className="challenge-grid challenge-grid-large" aria-label="Loading challenges" aria-busy="true">{[0,1,2].map((item) => <div className="skeleton-card" key={item}><span /><span /><span /><span /></div>)}</div> : filteredChallenges.length ? <div className="challenge-grid challenge-grid-large">{filteredChallenges.map((item) => <ChallengeCard challenge={item} key={item.id} onOpen={openChallenge} onJoin={joinChallenge} />)}</div> : <div className="empty-state"><span className="empty-icon"><Compass size={23} /></span><h2 className="font-display">No challenges found</h2><p>Try a different search or pick another category.</p><button className="button-outline" onClick={() => { setFilter('All'); setSearch('') }}>Clear filters</button></div>}
      <div className="create-banner"><div className="create-banner-icon"><Sparkles size={21} /></div><div><strong>Have a habit in mind?</strong><span>Make a challenge that feels like you.</span></div><button onClick={() => setDialog('create-challenge')}>Create one <ArrowRight size={15} /></button></div>
    </>
  }

  function renderCommunity() {
    return <><div className="page-intro-row"><div><span className="eyebrow">LITTLE WINS, SHARED</span><h1 className="font-display">Community</h1><p>A good day gets even better when you share it.</p></div><button className="button-lime" onClick={() => setDialog('share-win')}><Plus size={17} /> Share a win</button></div>
      <div className="community-layout"><div className="feed-column">{posts.map((post) => <article className="feed-card" key={post.id}><div className="feed-post-head"><Avatar initials={post.avatar} tone={post.avatar === 'MC' ? 'purple' : post.avatar === 'AY' ? 'coral' : 'lime'} /><div className="feed-person"><strong>{post.name}</strong><span>{post.handle} <i>·</i> {post.time}</span></div>{post.handle !== profile.username && <button className={`follow-button ${following.includes(post.handle) ? 'is-following' : ''}`} onClick={() => setFollowing((current) => current.includes(post.handle) ? current.filter((handle) => handle !== post.handle) : [...current, post.handle])}>{following.includes(post.handle) ? 'Following' : 'Follow'}</button>}</div><p className="feed-copy">{post.text}</p><span className="feed-challenge"><Target size={13} /> {post.challenge}</span><div className="feed-actions"><button className={post.liked ? 'liked' : ''} onClick={() => setPosts((current) => current.map((item) => item.id === post.id ? { ...item, liked: !item.liked, likes: item.likes + (item.liked ? -1 : 1) } : item))}><Heart size={17} fill={post.liked ? 'currentColor' : 'none'} /> {post.likes}</button><button onClick={() => document.getElementById(`comment-${post.id}`)?.focus()}><MessageCircle size={17} /> {post.comments.length || 'Comment'}</button><button aria-label="More post options" onClick={() => notify('More community options coming soon.')}><MoreHorizontal size={18} /></button></div>{post.comments.length > 0 && <div className="comments-list">{post.comments.map((comment, index) => <p key={`${post.id}-${index}`}><strong>You</strong> {comment}</p>)}</div>}<form className="comment-form" onSubmit={(event) => { event.preventDefault(); const text = commentInputs[post.id]?.trim(); if (!text) return; setPosts((current) => current.map((item) => item.id === post.id ? { ...item, comments: [...item.comments, text] } : item)); setCommentInputs((current) => ({ ...current, [post.id]: '' })) }}><Avatar initials={profile.avatar} size="small" /><input id={`comment-${post.id}`} value={commentInputs[post.id] || ''} onChange={(event) => setCommentInputs((current) => ({ ...current, [post.id]: event.target.value }))} placeholder="Add a kind comment..." aria-label={`Comment on ${post.name}'s post`} /><button aria-label="Post comment"><Send size={16} /></button></form></article>)}</div>
        <aside className="community-aside"><div className="aside-card"><span className="aside-icon"><Heart size={17} /></span><h3 className="font-display">A little encouragement goes a long way</h3><p>Celebrate the effort, not just the outcome. That's how we grow together.</p><button onClick={() => setDialog('share-win')}>Share your progress <ArrowRight size={14} /></button></div><div className="aside-card people-card"><span className="eyebrow">YOUR PEOPLE</span><div className="avatar-stack"><Avatar initials="MC" tone="purple" /><Avatar initials="AY" tone="coral" /><Avatar initials="EB" tone="gold" /><Avatar initials="+8" tone="plain" /></div><strong>12 friends on the journey</strong><span>Good habits love good company.</span></div></aside></div>
    </>
  }

  function renderLeaderboard() {
    return <><div className="page-intro-row"><div><span className="eyebrow">CELEBRATE THE SHOWING UP</span><h1 className="font-display">Your league</h1><p>Friendly faces, little wins, and a reason to keep going.</p></div><button className="select-button" onClick={() => setLeague(league === 'Sunstone' ? 'Wildflower' : 'Sunstone')}><span className="league-gem"><Trophy size={17} /></span>{league} League <ChevronDown size={16} /></button></div>
      <div className="league-hero"><div className="league-hero-copy"><span className="league-tag"><Crown size={13} /> THIS WEEK'S LEAGUE</span><h2 className="font-display">{league} League</h2><p>Keep showing up to climb the ranks. The top 3 move up next week!</p><div className="league-countdown"><Clock3 size={15} /> Week ends in <strong>2 days, 14 hours</strong></div></div><div className="league-podium"><div className="podium-person silver"><Avatar initials="AY" tone="coral" /><b>2</b><span>Amina</span></div><div className="podium-person gold"><Crown size={19} /><Avatar initials="MC" tone="purple" /><b>1</b><span>Maya</span></div><div className="podium-person bronze"><Avatar initials="DW" /><b>3</b><span>You</span></div></div></div>
      <div className="leaderboard-card"><div className="leaderboard-head"><div><h2 className="font-display">League standings</h2><p>Your effort is adding up. Keep that good energy.</p></div><div className="leader-tabs">{['Weekly', 'All time'].map((tab) => <button className={leaderboardTab === tab ? 'selected' : ''} key={tab} onClick={() => setLeaderboardTab(tab)}>{tab}</button>)}</div></div><div className="ranking-list">{leaderboard.map((person, index) => <div className={`ranking-row ${person.you ? 'ranking-you' : ''}`} key={person.handle}><span className={`rank-number ${index < 3 ? `rank-${index + 1}` : ''}`}>{index + 1}</span><Avatar initials={person.avatar} tone={person.avatar === 'MC' ? 'purple' : person.avatar === 'AY' ? 'coral' : person.avatar === 'EB' ? 'gold' : 'lime'} /><span className="ranking-person"><strong>{person.name}{person.you && <i>YOU</i>}</strong><small>{person.handle}</small></span><span className="ranking-streak"><Flame size={14} /> {person.streak} days</span><strong className="ranking-xp">{(person.xp + (leaderboardTab === 'All time' ? 1400 : 0)).toLocaleString()} <small>XP</small></strong></div>)}</div><button className="leaderboard-footer" onClick={() => notify("You're doing great — keep building your streak!")}>Your rank is looking good <ArrowDownRight size={15} /></button></div>
    </>
  }

  function renderGroups() {
    const joinedCount = groups.filter((group) => group.joined).length
    return <><div className="page-intro-row"><div><span className="eyebrow">FIND YOUR PEOPLE</span><h1 className="font-display">Good things grow together</h1><p>Small, supportive circles to help your habits take root.</p></div><button className="button-lime" onClick={() => setDialog('create-group')}><Plus size={17} /> Start a group</button></div>
      <div className="group-summary"><span className="group-summary-mark"><Users size={20} /></span><div><strong>{joinedCount} groups in your corner</strong><span>A little accountability makes a big difference.</span></div><span className="group-summary-count">{joinedCount}<small> joined</small></span></div>
      {groups.length ? <div className="groups-grid">{groups.map((group, index) => <article className={`group-card group-tone-${index % 4}`} key={group.id}><div className="group-card-head"><span className="group-emoji">{group.icon}</span><span className="group-members"><Users size={13} /> {group.members}</span></div><h3 className="font-display">{group.name}</h3><p>{group.topic}</p><div className="group-card-bottom"><div className="mini-member-stack"><Avatar initials="MC" size="tiny" tone="purple" /><Avatar initials="AY" size="tiny" tone="coral" /><Avatar initials="DW" size="tiny" /><span>+{Math.max(0, group.members - 3)}</span></div><button className={group.joined ? 'group-joined' : 'group-join'} onClick={() => { if (group.joined) { setPendingGroup(group); setDialog('leave-group'); return } setGroups((current) => current.map((item) => item.id === group.id ? { ...item, joined: true, members: item.members + 1 } : item)); notify(`Welcome to ${group.name}!`) }}>{group.joined ? <><Check size={14} /> Joined</> : <><Plus size={14} /> Join group</>}</button></div></article>)}</div> : <div className="empty-state"><span className="empty-icon"><Users size={22} /></span><h2 className="font-display">Your circle starts here</h2><p>Create a group or browse to find your people.</p></div>}
      <div className="group-note"><Flower2 size={20} /><span><strong>There’s room for every kind of growth.</strong> Whether you’re building, reading, moving, or simply finding your rhythm.</span></div>
    </>
  }

  function renderProfile() {
    return <><div className="profile-hero"><div className="profile-avatar-wrap"><Avatar initials={profile.avatar} size="large" /><span className="profile-level">LVL {profile.level}</span></div><div className="profile-main"><span className="eyebrow">YOUR JOURNEY SO FAR</span><h1 className="font-display">{profile.name}</h1><p>{profile.username} <span>·</span> Making a little progress every day</p><button className="button-outline" onClick={() => setDialog('edit-profile')}><Settings2 size={15} /> Edit profile</button></div><div className="profile-xp-total"><span><Sparkles size={16} /> TOTAL XP</span><strong>{profile.xp.toLocaleString()}</strong><small>Level {profile.level} explorer</small></div></div>
      <div className="stats-grid"><div className="stat-card stat-orange"><span><Flame size={18} /> CURRENT STREAK</span><strong>{profile.streak}<small> days</small></strong><p>Best streak: {profile.bestStreak || profile.streak} days</p></div><div className="stat-card stat-gold"><span><Zap size={18} /> XP EARNED</span><strong>{profile.xp.toLocaleString()}</strong><p>Just keep showing up</p></div><div className="stat-card stat-purple"><span><Target size={18} /> CHALLENGES</span><strong>{challenges.filter((item) => item.completed).length}<small> complete</small></strong><p>{challenges.filter((item) => item.joined && !item.completed).length} in progress</p></div><div className="stat-card stat-lime"><span><CalendarDays size={18} /> CHECK-INS</span><strong>{profile.checkinCount ?? Math.max(12, profile.streak + 4)}<small> days</small></strong><p>Consistency looks good on you</p></div></div>
      <div className="section-block achievement-section"><SectionTitle eyebrow="COLLECTED ALONG THE WAY" title="Your achievements" /><div className="achievement-grid">{achievements.map((badge) => <div key={badge.title} className={`achievement-card ${badge.unlocked ? '' : 'achievement-locked'}`}><span className={`achievement-icon achievement-${badge.tone}`}>{badge.unlocked ? badge.icon : <LockKeyhole size={16} />}</span><strong>{badge.title}</strong><span>{badge.note}</span>{badge.unlocked && <i><Check size={11} /> Earned</i>}</div>)}</div></div>
      <div className="section-block profile-challenges"><SectionTitle eyebrow="KEEP THE GOOD THING GOING" title="Your challenges" action="Explore more" onAction={() => setView('challenges')} /><div className="challenge-grid">{challenges.filter((item) => item.joined).map((item) => <ChallengeCard challenge={item} key={item.id} onOpen={openChallenge} onJoin={joinChallenge} />)}</div>{!challenges.some((item) => item.joined) && <div className="empty-inline">No active challenges yet. <button onClick={() => setView('challenges')}>Find your first one <ArrowRight size={14} /></button></div>}</div>
    </>
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand-lockup" onClick={() => setView('dashboard')} aria-label="DailyStreak home"><span className="brand-mark"><span /></span><span className="font-display">daily<span>streak</span></span></button>
        <div className="sidebar-section-label">YOUR SPACE</div>
        <nav className="side-nav" aria-label="Main navigation">{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${view === id ? 'nav-active' : ''}`} onClick={() => setView(id)}><Icon size={18} strokeWidth={view === id ? 2.4 : 1.9} /><span>{label}</span>{id === 'community' && <i className="nav-indicator" />}</button>)}</nav>
        <div className="sidebar-bottom">
          <div className="sidebar-streak-card"><div className="sidebar-streak-ornament">✦</div><span className="eyebrow">YOU'RE GLOWING</span><strong>{profile.streak} day streak <span>🔥</span></strong><p>One good day at a time.</p><button onClick={() => { setDialog('checkin'); setProof('') }}>{profile.checkedInToday ? 'You showed up today' : 'Check in today'} <ArrowRight size={14} /></button></div>
          <button className="sidebar-profile" onClick={() => setView('profile')}><Avatar initials={profile.avatar} /><span><strong>{profile.name}</strong><small>Level {profile.level} · {profile.xp.toLocaleString()} XP</small></span><ChevronRight size={16} /></button>
        </div>
      </aside>
      <main className="main-shell">
        <header className="topbar"><div className="breadcrumbs"><span>My space</span><ChevronRight size={14} /><strong>{pageTitle}</strong></div><div className="topbar-right"><span className="topbar-level"><Sparkles size={14} /> {profile.xp.toLocaleString()} XP</span><button className="icon-btn notification-btn" aria-label="Notifications" onClick={() => notify('You’re all caught up. Keep that good energy!')}><Bell size={18} /><i /></button><button className="topbar-signin" onClick={() => { if (signedIn) handleSignOut(); else { setAuthMode('sign-in'); setAuthError(''); setDialog('auth') } }}>{signedIn ? <><LogIn size={15} /> Sign out</> : <><LogIn size={15} /> Sign in</>}</button></div></header>
        <div className="page-content"><AnimatePresence mode="wait"><motion.div key={view} className="page-view" initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reducedMotion ? 0 : -5 }} transition={{ duration: reducedMotion ? 0 : .2 }}>{view === 'dashboard' ? renderDashboard() : view === 'challenges' ? renderChallenges() : view === 'community' ? renderCommunity() : view === 'leaderboard' ? renderLeaderboard() : view === 'groups' ? renderGroups() : view === 'profile' ? renderProfile() : <NotFound onHome={() => setView('dashboard')} />}</motion.div></AnimatePresence></div>
      </main>
      <nav className="mobile-nav" aria-label="Mobile navigation">{[...navigation, { id: 'profile', label: 'Profile', icon: CircleUserRound }].map(({ id, label, icon: Icon }) => <button key={id} className={view === id ? 'mobile-active' : ''} onClick={() => setView(id)}><Icon size={20} /><span>{label}</span></button>)}</nav>
      <Toast toast={toast} onDismiss={() => setToast('')} />

      <Dialog open={dialog === 'checkin'} onClose={closeDialog} title="Take a moment for you">
        <div className="checkin-dialog-body"><div className="checkin-celebration"><span>✦</span><div><Flame size={26} fill="currentColor" /></div><span>✧</span></div><p className="dialog-lead">{profile.checkedInToday ? 'You already made today count.' : 'You showed up for yourself. That’s what counts.'}</p><p className="dialog-description">{profile.checkedInToday ? 'Your streak is safe. Come back tomorrow and keep your rhythm going.' : 'A small moment of intention keeps your streak alive and your momentum growing.'}</p><div className="checkin-reward"><span><Flame size={17} /> {profile.streak + (profile.checkedInToday ? 0 : 1)} day streak</span><span><Sparkles size={16} /> +25 XP</span></div><label className="field-label">A little note to future you <span>optional</span><textarea rows="3" maxLength="180" value={proof} onChange={(event) => setProof(event.target.value)} placeholder="What are you proud of today?" /></label><label className="proof-upload"><ImagePlus size={17} /><span>Add a photo <small>optional, stays on this device</small></span><input type="file" accept="image/*" onChange={(event) => setProofImage(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : '')} /></label>{proofImage && <img className="proof-preview" src={proofImage} alt="Your check-in preview" />}<button className="button-dark button-full" onClick={() => checkIn()} disabled={profile.checkedInToday}><CheckCircle2 size={17} /> {profile.checkedInToday ? 'Already checked in' : 'Complete check-in'}</button><p className="mock-note">{signedIn ? 'Your check-in and note are saved to your account.' : 'Sample check-ins are saved only in this browser.'}</p></div>
      </Dialog>

      <Dialog open={dialog === 'challenge'} onClose={closeDialog} title={activeChallenge?.title || 'Challenge details'}>
        {activeChallenge && <div className="challenge-dialog-body"><div className={`challenge-detail-art detail-${activeChallenge.color}`}><span>{activeChallenge.icon}</span><div className="challenge-detail-stars">✦ · ✧</div></div><span className="category-chip">{activeChallenge.category}</span><p className="detail-description">{activeChallenge.detail} Build a routine that feels good, one day at a time.</p><div className="detail-stats"><div><Clock3 size={16} /><strong>{activeChallenge.duration}</strong><span>duration</span></div><div><Sparkles size={16} /><strong>{activeChallenge.reward} XP</strong><span>reward</span></div><div><Target size={16} /><strong>{activeChallenge.progress} days</strong><span>your progress</span></div></div><div className="detail-progress"><div className="progress-track"><span style={{ width: `${Math.min(100, activeChallenge.progress / Number(activeChallenge.duration.split(' ')[0]) * 100)}%` }} /></div><span>{Math.min(100, Math.round(activeChallenge.progress / Number(activeChallenge.duration.split(' ')[0]) * 100))}% complete</span></div>{proofNotes.filter((item) => item.challengeId === activeChallenge.id && item.note).slice(-1).map((item) => <p className="saved-proof" key={item.id}><strong>Your note</strong> “{item.note}”</p>)}{activeChallenge.completed ? <div className="completed-banner"><Award size={18} /> Challenge complete — you did it!</div> : activeChallenge.joined ? <button className="button-dark button-full" onClick={() => { setProof(''); setDialog('challenge-checkin') }}><CheckCircle2 size={17} /> Check in for today <Sparkles size={16} /></button> : <button className="button-dark button-full" onClick={() => joinChallenge(activeChallenge)}><Plus size={17} /> Join this challenge</button>}<p className="mock-note">Challenge progress is saved in this browser.</p></div>}
      </Dialog>

      <Dialog open={dialog === 'challenge-checkin'} onClose={closeDialog} title="Your daily progress">
        <div className="checkin-dialog-body"><div className="checkin-reward"><span><Target size={16} /> {activeChallenge?.title}</span><span><Sparkles size={16} /> +40 XP</span></div><p className="dialog-description">What did showing up look like for you today?</p><label className="field-label">Proof or a note <span>optional</span><textarea rows="3" maxLength="180" value={proof} onChange={(event) => setProof(event.target.value)} placeholder="I spent 20 minutes reading..." /></label><label className="proof-upload"><ImagePlus size={17} /><span>Add a photo <small>optional, stays on this device</small></span><input type="file" accept="image/*" onChange={(event) => setProofImage(event.target.files?.[0] ? URL.createObjectURL(event.target.files[0]) : '')} /></label>{proofImage && <img className="proof-preview" src={proofImage} alt="Your challenge check-in preview" />}<button className="button-dark button-full" onClick={() => checkIn(activeChallenge?.id)}><CheckCircle2 size={17} /> Save today’s check-in</button><p className="mock-note">Progress is just for you. This is a local demo.</p></div>
      </Dialog>

      <Dialog open={dialog === 'create-challenge'} onClose={closeDialog} title="Make a little promise">
        <form className="form-dialog" onSubmit={addChallenge}><p className="dialog-description">A good challenge starts with something you care about.</p><label className="field-label">Challenge name<input required maxLength="48" value={newChallenge.title} onChange={(event) => setNewChallenge((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Ten pages a day" /></label><label className="field-label">Category<select value={newChallenge.category} onChange={(event) => setNewChallenge((current) => ({ ...current, category: event.target.value }))}>{['Coding', 'Reading', 'Fitness', 'Meditation', 'Wellness'].map((category) => <option key={category}>{category}</option>)}</select></label><label className="field-label">What’s the daily habit?<textarea rows="2" maxLength="100" value={newChallenge.detail} onChange={(event) => setNewChallenge((current) => ({ ...current, detail: event.target.value }))} placeholder="Make it clear and kind to yourself." /></label><label className="field-label">Challenge length<select value={newChallenge.duration} onChange={(event) => setNewChallenge((current) => ({ ...current, duration: event.target.value }))}>{['7 days', '14 days', '21 days', '30 days'].map((duration) => <option key={duration}>{duration}</option>)}</select></label>{formError && <p className="form-error" role="alert">{formError}</p>}<button className="button-dark button-full" type="submit"><Sparkles size={17} /> Create my challenge</button><p className="mock-note">{signedIn ? 'Your challenge is saved to your account.' : 'Custom challenges are saved in this browser.'}</p></form>
      </Dialog>

      <Dialog open={dialog === 'create-group'} onClose={closeDialog} title="Start a good thing">
        <form className="form-dialog" onSubmit={addGroup}><p className="dialog-description">Create a welcoming place for people to grow together.</p><label className="field-label">Group name<input required maxLength="36" value={newGroup.name} onChange={(event) => setNewGroup((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. The daily doodlers" /></label><label className="field-label">What brings you together?<input maxLength="60" value={newGroup.topic} onChange={(event) => setNewGroup((current) => ({ ...current, topic: event.target.value }))} placeholder="A shared habit or intention" /></label><button className="button-dark button-full" type="submit"><Users size={17} /> Create your group</button><p className="mock-note">Groups are a local demo and aren't publicly shared.</p></form>
      </Dialog>

      <Dialog open={dialog === 'leave-group'} onClose={closeDialog} title="Take a little break?">
        <div className="form-dialog"><p className="dialog-description">Leave {pendingGroup?.name || 'this group'} for now? You can always join again when it feels right.</p><div className="confirmation-actions"><button className="button-outline" onClick={closeDialog}>Stay in group</button><button className="button-dark" onClick={() => { if (pendingGroup) setGroups((current) => current.map((item) => item.id === pendingGroup.id ? { ...item, joined: false, members: Math.max(0, item.members - 1) } : item)); closeDialog(); notify(`You left ${pendingGroup?.name || 'the group'}.`) }}>Leave group</button></div></div>
      </Dialog>

      <Dialog open={dialog === 'share-win'} onClose={closeDialog} title="Share a little win">
        <form className="form-dialog" onSubmit={(event) => { event.preventDefault(); const text = event.currentTarget.elements.win.value.trim(); if (!text) return; setPosts((current) => [{ id: Date.now(), name: profile.name, handle: profile.username, avatar: profile.avatar, time: 'Just now', text, challenge: 'A little personal win', likes: 0, liked: false, comments: [] }, ...current]); closeDialog(); setView('community'); notify('Your win is on the community board!') }}><p className="dialog-description">Big or small, your progress deserves a moment.</p><label className="field-label">What would you like to share?<textarea name="win" required rows="4" maxLength="220" placeholder="I’m proud that I..." /></label><p className="share-privacy"><ShieldCheck size={14} /> Shared in this local demo only</p><button className="button-dark button-full" type="submit"><Send size={16} /> Share with the community</button></form>
      </Dialog>

      <Dialog open={dialog === 'auth'} onClose={closeDialog} title={authMode === 'sign-in' ? 'Welcome back' : 'Make room to grow'}>
      <form className="form-dialog auth-form" onSubmit={handleAuthSubmit}><p className="dialog-description">{authMode === 'sign-in' ? 'Your next good day is waiting.' : 'Start building a rhythm that feels like you.'}</p>{authMode === 'sign-up' && <label className="field-label">Your name<input name="name" required maxLength="50" placeholder="Desalegn Wale" /></label>}<label className="field-label">Email address<input name="email" required type="email" autoComplete="email" defaultValue={authMode === 'sign-in' ? profile.email : ''} placeholder="you@example.com" /></label><label className="field-label">Password<input name="password" required type="password" minLength={authMode === 'sign-up' ? 12 : 1} autoComplete={authMode === 'sign-up' ? 'new-password' : 'current-password'} placeholder={authMode === 'sign-up' ? 'At least 12 characters' : 'Your password'} /></label>{authError && <p className="form-error" role="alert">{authError}</p>}{backendStatus === 'unavailable' && <p className="form-error" role="status">Account service is not configured for this deployment. Demo features still work in this browser.</p>}<button className="button-dark button-full" type="submit" disabled={authSubmitting || backendStatus === 'unavailable'}>{authSubmitting ? 'Please wait…' : authMode === 'sign-in' ? 'Sign in' : 'Create my account'} <ArrowRight size={16} /></button><p className="mock-note">{backendStatus === 'ready' ? 'Accounts and saved progress use the configured DailyStreak backend.' : 'Email verification and password reset are not available yet.'}</p><button type="button" className="auth-switch" onClick={() => { setAuthMode(authMode === 'sign-in' ? 'sign-up' : 'sign-in'); setAuthError('') }}>{authMode === 'sign-in' ? 'New to DailyStreak? Create an account' : 'Already have an account? Sign in'}</button></form>
      </Dialog>

      <Dialog open={dialog === 'edit-profile'} onClose={closeDialog} title="Your profile">
        <form className="form-dialog" onSubmit={handleProfileSubmit}><label className="field-label">Name<input name="name" defaultValue={profile.name} maxLength="50" /></label><label className="field-label">Username<input name="username" defaultValue={profile.username} maxLength="24" /></label><label className="field-label">Email<input name="email" type="email" defaultValue={profile.email} disabled={signedIn} /></label>{formError && <p className="form-error" role="alert">{formError}</p>}<button className="button-dark button-full" type="submit"><Check size={16} /> Save changes</button><p className="mock-note">{signedIn ? 'Name and username are saved to your account. Email cannot be changed here.' : 'Sample profile details are stored only in this browser.'}</p></form>
      </Dialog>
    </div>
  )
}
