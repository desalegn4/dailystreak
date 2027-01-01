import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowDownRight, ArrowRight, Award, Bell, BarChart3, BookOpen, Check, CheckCircle2,
  ChevronDown, ChevronRight, CircleHelp, Clock3, Compass, Flame, Flower2, Heart,
  Home, ImagePlus, LockKeyhole, LogIn, MessageCircle, MoreHorizontal, Plus, Search,
  Send, Settings2, ShieldCheck, Sparkles, Sprout, Star, Target, Trophy, Users, Trash2,
  Zap, Menu, X, Crown, Medal, FlameKindling, CalendarDays, ArrowUpRight, Moon, Sun,
} from 'lucide-react'
import { usePersistedState } from './hooks/usePersistedState'
import { apiRequest } from './lib/api'
import { resolveMusicLink } from './lib/spotify'
import {
  formatCountdown, getDateKey, getRemainingMs,
} from './lib/session'
import Dialog from './components/Dialog'
import ProfileSocialStrip from './components/ProfileSocialStrip'
import StudyRoom from './components/StudyRoom'
import Ember from './components/Ember'
import PublicProfile from './pages/PublicProfile'
import { motionDuration, reducedMotion, standardTransition } from './lib/motion'
import NotFound from './pages/NotFound'
import {
  initialAchievements,
} from './data/mockData'

const navigation = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'challenges', label: 'Challenges', icon: Target },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'groups', label: 'Groups', icon: Sprout },
]

const transition = standardTransition
function profileHandleFromPath() {
  const match = /^\/profile\/([^/]+)\/?$/.exec(window.location.pathname)
  if (!match) return ''
  try { return decodeURIComponent(match[1]).replace(/^@/, '') } catch { return '' }
}

const emptyProfile = {
  name: '',
  username: '',
  email: '',
  level: 1,
  xp: 0,
  streak: 0,
  bestStreak: 0,
  checkinCount: 0,
  checkedInToday: false,
  avatar: '',
  avatarUrl: '',
  bio: '',
  visibility: 'private',
  createdAt: null,
}

function Avatar({ initials, src = '', size = 'normal', tone = 'lime', alt = 'User avatar' }) {
  return <span className={`avatar avatar-${tone} avatar-${size}`} aria-hidden="true">{src ? <img src={src} alt={alt} /> : initials}</span>
}
function ProgressRing({ value = 75, size = 58, stroke = 5, color = '#F97316' }) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  return (
    <svg className="progress-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${value}% complete`}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#eee9dc" strokeWidth={stroke} />
      <motion.circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={circumference} initial={{ strokeDashoffset: circumference }} animate={{ strokeDashoffset: circumference * (1 - value / 100) }} transition={{ duration: reducedMotion ? 0 : motionDuration.progress, ease: 'easeOut' }} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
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

function FocusTimer({ session, remainingMs, onGiveUp, onPauseResume, busy = false }) {
  const defaultMusicUrl = 'https://youtu.be/zmeHQsFYOYg?si=T0EtK4Rp7Q0hCBS-'
  const [musicUrl, setMusicUrl] = usePersistedState('dailystreak-spotify-url', defaultMusicUrl)
  const [musicInput, setMusicInput] = useState(musicUrl)
  useEffect(() => {
    if (musicUrl === 'https://open.spotify.com/playlist/0vvXsWCC9xrXsKd4FyS8kM') {
      setMusicUrl(defaultMusicUrl)
      setMusicInput(defaultMusicUrl)
    }
  }, [musicUrl, defaultMusicUrl, setMusicUrl])
  const [musicOpen, setMusicOpen] = useState(true)
  const [musicError, setMusicError] = useState('')
  const music = resolveMusicLink(musicUrl)
  const saveMusic = (event) => {
    event.preventDefault()
    const nextMusic = resolveMusicLink(musicInput.trim())
    if (!nextMusic) {
      setMusicError('That link is not supported yet. Try YouTube, Spotify, SoundCloud, or a direct audio URL.')
      return
    }
    setMusicUrl(musicInput.trim())
    setMusicError('')
    setMusicOpen(true)
  }
  const resetMusic = () => {
    setMusicUrl(defaultMusicUrl)
    setMusicInput(defaultMusicUrl)
    setMusicError('')
    setMusicOpen(true)
  }
  const durationMs = Math.max(1, Number(session.durationSeconds || 0) * 1000 || session.endsAt - session.startedAt)
  const progress = Math.max(0, Math.min(1, remainingMs / durationMs))
  const radius = 104
  const circumference = 2 * Math.PI * radius
  return <div className="focus-timer-view"><div className="focus-timer-ring" role="timer" aria-label={`${formatCountdown(remainingMs)} remaining`}><svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r={radius} className="focus-ring-track" /><motion.circle cx="120" cy="120" r={radius} className="focus-ring-progress" strokeDasharray={circumference} initial={false} animate={{ strokeDashoffset: circumference * (1 - progress) }} transition={{ duration: reducedMotion ? 0 : 1.05, ease: 'linear' }} /></svg><div className="focus-timer-readout"><strong>{formatCountdown(remainingMs)}</strong><span>{remainingMs <= 0 ? 'SAVING SESSION' : 'TIME LEFT'}</span></div></div><span className="focus-timer-label">FOCUS SESSION</span><h2 className="font-display">{session.challengeTitle || 'Stay in your zone'}</h2><p>{session.status === 'paused' ? 'Your focus is on hold. Resume when you are ready.' : 'One thing at a time. You’ve got this.'}</p><div className="focus-timer-actions"><button className="button-lime focus-pause-resume" type="button" onClick={() => onPauseResume(session)} disabled={busy}>{busy ? 'Saving…' : session.status === 'paused' ? 'Resume focus' : 'Pause timer'}</button><button className="button-outline focus-give-up" onClick={() => onGiveUp(session)}>Give up</button></div>
    <section className="focus-music" aria-label="Optional study music">
      <div className="focus-music-heading"><div><span className="eyebrow">OPTIONAL STUDY MUSIC</span><strong>Listen while you focus</strong></div>{music && <button type="button" className="text-button" onClick={() => setMusicOpen((open) => !open)}>{musicOpen ? 'Hide player' : 'Show player'}</button>}</div>
      {(!music || musicOpen) && <form onSubmit={saveMusic}>
        <label htmlFor="music-link">Paste a YouTube, Spotify, SoundCloud or direct audio link</label>
        <div><input id="music-link" value={musicInput} onChange={(event) => { setMusicInput(event.target.value); setMusicError('') }} placeholder="Paste your music link here…" /><button type="submit">{music ? 'Change' : 'Add music'}</button></div>
        {musicError && <p role="alert">{musicError}</p>}
        {musicUrl !== defaultMusicUrl && <button type="button" className="focus-music-reset" onClick={resetMusic}>Back to Jazz default</button>}
      </form>}
      {music && musicOpen && (music.kind === 'audio'
        ? <audio className="focus-music-audio" controls preload="none" src={music.embedUrl}>Your browser does not support audio playback.</audio>
        : <iframe title={`${music.provider} study music player`} src={music.embedUrl} style={{ height: music.height }} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />)}
      {music && musicOpen && <span className="focus-music-saved">{music.provider} player. Playback availability depends on the source, account, region and embedding permissions. <a href={music.externalUrl} target="_blank" rel="noreferrer">Open in {music.provider}</a>{musicUrl !== defaultMusicUrl && <> · <button type="button" className="focus-music-reset-inline" onClick={resetMusic}>Use Jazz default</button></>}</span>}
      {music && !musicOpen && <span className="focus-music-saved">Music player hidden. Your saved link is ready when you are.</span>}
    </section>
  </div>
}
function SessionCountdown({ session, remainingMs, onGiveUp, compact = false }) {
  return <div className={`session-status-card ${compact ? 'session-status-compact' : ''}`} role="status">
    <div><span className="session-status-label"><Clock3 size={14} /> {session.status === 'completing' ? 'Saving session' : session.status === 'paused' ? 'Session paused' : 'Session in progress'}</span><strong className="session-countdown">{session.status === 'completing' ? 'Finishing…' : formatCountdown(remainingMs)}</strong></div>
    {onGiveUp && ['running', 'paused'].includes(session.status) && <button className="button-outline" onClick={() => onGiveUp(session)}>Give up</button>}
  </div>
}

function toClientSession(session) {
  return {
    ...session,
    startedAt: new Date(session.startedAt).getTime(),
    endsAt: new Date(session.endsAt).getTime(),
    status: session.status === 'active' ? 'running' : session.status,
    ...(session.status === 'paused' && Number.isFinite(Number(session.remainingSeconds)) ? { endsAt: Date.now() + Number(session.remainingSeconds) * 1000 } : {}),
    pausedSeconds: Number(session.pausedSeconds || 0),
    focusedSeconds: Number(session.focusedSeconds || 0),
    xpEarned: Number(session.xpAwarded || 0),
  }
}

function formatStudyTime(totalSeconds = 0) {
  const minutes = Math.floor(Math.max(0, totalSeconds) / 60)
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours === 0) return remainingMinutes + 'm'
  if (remainingMinutes === 0) return hours + 'h'
  return hours + 'h ' + remainingMinutes + 'm'
}

function getChallengeStreaks(dateKeys = []) {
  const sorted = [...new Set(dateKeys)].sort()
  if (!sorted.length) return { current: 0, longest: 0 }
  const dayMs = 86400000
  let longest = 1
  let run = 1
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = Date.parse(sorted[index - 1] + 'T00:00:00Z')
    const currentDate = Date.parse(sorted[index] + 'T00:00:00Z')
    run = currentDate - previous === dayMs ? run + 1 : 1
    longest = Math.max(longest, run)
  }
  const today = getDateKey(new Date())
  const yesterdayDate = new Date()
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  const yesterday = getDateKey(yesterdayDate)
  const latest = sorted[sorted.length - 1]
  let current = 0
  if (latest === today || latest === yesterday) {
    current = 1
    for (let index = sorted.length - 1; index > 0; index -= 1) {
      const previous = Date.parse(sorted[index - 1] + 'T00:00:00Z')
      const next = Date.parse(sorted[index] + 'T00:00:00Z')
      if (next - previous !== dayMs) break
      current += 1
    }
  }
  return { current, longest }
}

function ChallengeCard({ challenge, onOpen, onJoin, onStart, onGiveUp, onEdit, onDelete, session, remainingMs }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const durationDays = Math.max(1, Number.parseInt(challenge.duration, 10) || 7)
  const progress = Math.min(100, Math.round(challenge.progress / durationDays * 100))
  const isActiveSession = session && session.challengeId === challenge.id
  const actionLabel = isActiveSession ? 'In session' : challenge.completed ? 'Complete' : challenge.checkedInOn === getDateKey() ? 'Start another session' : 'Start session'
  return (
    <article className="challenge-flat-row">
      <div className="challenge-flat-head">
        <button type="button" className="challenge-flat-title" onClick={() => onOpen(challenge)} aria-label={`View ${challenge.title} details`}>{challenge.title}</button>
        <button type="button" className="challenge-flat-start" onClick={() => onStart(challenge)} disabled={challenge.completed || Boolean(session)}>{actionLabel}</button>
        {challenge.createdByMe && <div className="challenge-flat-menu">
          <button type="button" className="challenge-flat-more" aria-label={`More options for ${challenge.title}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><MoreHorizontal size={18}/></button>
          {menuOpen && <div className="challenge-flat-popover" role="menu">
            <button type="button" role="menuitem" disabled={Boolean(isActiveSession)} onClick={() => { setMenuOpen(false); onEdit(challenge) }}><Settings2 size={15}/> Edit challenge</button>
            <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onDelete(challenge) }}><Trash2 size={15}/> Delete challenge</button>
          </div>}
        </div>}
      </div>
      <p className="challenge-flat-description">{challenge.description || `A little progress on ${challenge.title} every day.`}</p>
      <div className="challenge-flat-meta"><span>{challenge.category}</span><span>Private</span><span>+{challenge.reward} XP</span></div>
      <div className="challenge-flat-progress">
        <div className="challenge-flat-track" role="progressbar" aria-label={`${challenge.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{width: `${progress}%`}} /></div>
        <span>{challenge.progress}/{durationDays}</span>
      </div>
      {isActiveSession &&       <SessionCountdown session={session} remainingMs={remainingMs} onGiveUp={() => onGiveUp(session)} compact />}
    </article>
  )
}

function playCelebrationSound(audioContext) {
  if (!audioContext) return
  const play = () => {
    const startAt = audioContext.currentTime + 0.035
    const melody = [
      { note: 784, at: 0, length: 0.18 },
      { note: 988, at: 0.15, length: 0.18 },
      { note: 1175, at: 0.3, length: 0.22 },
      { note: 1568, at: 0.49, length: 0.34 },
      { note: 1175, at: 0.76, length: 0.17 },
      { note: 1568, at: 0.91, length: 0.2 },
      { note: 2093, at: 1.08, length: 0.38 },
      { note: 1568, at: 1.48, length: 0.18 },
      { note: 1760, at: 1.64, length: 0.18 },
      { note: 2093, at: 1.8, length: 0.24 },
      { note: 2349, at: 2.02, length: 0.52 },
    ]

    const playTone = (frequency, at, length, type = 'triangle', volume = 0.11) => {
      const oscillator = audioContext.createOscillator()
      const envelope = audioContext.createGain()
      const noteStart = startAt + at
      oscillator.type = type
      oscillator.frequency.setValueAtTime(frequency, noteStart)
      envelope.gain.setValueAtTime(0.0001, noteStart)
      envelope.gain.exponentialRampToValueAtTime(volume, noteStart + 0.018)
      envelope.gain.exponentialRampToValueAtTime(0.0001, noteStart + length)
      oscillator.connect(envelope)
      envelope.connect(audioContext.destination)
      oscillator.start(noteStart)
      oscillator.stop(noteStart + length + 0.025)
    }

    melody.forEach(({ note, at, length }) => {
      playTone(note, at, length, 'triangle', 0.105)
      playTone(note * 2, at, Math.min(length, 0.28), 'sine', 0.025)
    })

    // A warm, punchy chord lands with the final high note.
    ;[784, 988, 1175, 1568].forEach((note) => {
      playTone(note, 2.38, 0.58, 'sine', 0.032)
    })

    // A soft low-note accent gives the jingle a playful finish.
    const bass = audioContext.createOscillator()
    const bassEnvelope = audioContext.createGain()
    bass.type = 'sine'
    bass.frequency.setValueAtTime(180, startAt + 2.35)
    bass.frequency.exponentialRampToValueAtTime(75, startAt + 2.62)
    bassEnvelope.gain.setValueAtTime(0.0001, startAt + 2.35)
    bassEnvelope.gain.exponentialRampToValueAtTime(0.1, startAt + 2.38)
    bassEnvelope.gain.exponentialRampToValueAtTime(0.0001, startAt + 2.68)
    bass.connect(bassEnvelope)
    bassEnvelope.connect(audioContext.destination)
    bass.start(startAt + 2.35)
    bass.stop(startAt + 2.7)
  }

  if (audioContext.state === 'running') play()
  else audioContext.resume().then(play).catch(() => {})
}

function SessionFireworks() {
  const bursts = [
    { id: 'left', x: '28%', y: '48%', color: 'green' },
    { id: 'right', x: '72%', y: '38%', color: 'gold' },
  ]
  return <div className="session-fireworks" aria-hidden="true">
    {bursts.map((burst) => <span className={`session-fireworks-burst session-fireworks-${burst.color}`} key={burst.id} style={{ left: burst.x, top: burst.y }}>
      {Array.from({ length: 12 }, (_, index) => {
        const angle = (Math.PI * 2 * index) / 12
        const distance = 34 + (index % 3) * 9
        return <i key={index} style={{ '--dx': `${Math.cos(angle) * distance}px`, '--dy': `${Math.sin(angle) * distance}px`, '--delay': `${(index % 4) * 35}ms` }} />
      })}
    </span>)}
  </div>
}

export default function App() {
  const [profile, setProfile] = useState(emptyProfile)
  const [theme, setTheme] = usePersistedState('dailystreak-theme-v3', 'dark')
  const [challenges, setChallenges] = useState([])
  const [activityDays, setActivityDays] = useState([])
  const [posts, setPosts] = useState([])
  const [groups, setGroups] = useState([])
  const [expandedGroupId, setExpandedGroupId] = useState(null)
  const [selectedStudyGroup, setSelectedStudyGroup] = useState(null)
  const [achievements, setAchievements] = useState(() => initialAchievements.map((badge) => ({ ...badge, unlocked: false })))
  const [profileProgress, setProfileProgress] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileLoadingMore, setProfileLoadingMore] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileCalendar, setProfileCalendar] = useState(null)
  const [calendarError, setCalendarError] = useState('')
  const [calendarLoading, setCalendarLoading] = useState(false)
  const [showFullMobileCalendar, setShowFullMobileCalendar] = useState(false)
  const [profileAvatarData, setProfileAvatarData] = useState('')
  const [activeSession, setActiveSession] = useState(null)
  const [sessionActionBusy, setSessionActionBusy] = useState(false)
  const [sharingSessionId, setSharingSessionId] = useState(null)
  const [sessionShareError, setSessionShareError] = useState('')
  const [pendingSessionChallenge, setPendingSessionChallenge] = useState(null)
  const [selectedSessionMinutes, setSelectedSessionMinutes] = useState(60)
  const [customSessionLength, setCustomSessionLength] = useState(false)
  const [proofNotes, setProofNotes] = usePersistedState('dailystreak-proof-notes', [])
  const [following, setFollowing] = useState([])
  const [incomingFollowRequests, setIncomingFollowRequests] = useState([])
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [activityNotifications, setActivityNotifications] = useState([])
  const [notificationError, setNotificationError] = useState('')
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationFilter, setNotificationFilter] = useState('all')
  const [outgoingFollowRequests, setOutgoingFollowRequests] = useState([])
  const [peopleSearch, setPeopleSearch] = useState('')
  const [peopleResults, setPeopleResults] = useState([])
  const [feedMode, setFeedMode] = useState('for-you')
  const [communityCursor, setCommunityCursor] = useState(null)
  const [communityLoadingMore, setCommunityLoadingMore] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [authScreen, setAuthScreen] = useState(() => new URLSearchParams(window.location.search).get('auth') === 'failed' ? 'login' : 'welcome')
  const [backendStatus, setBackendStatus] = useState('checking')
  const [backendError, setBackendError] = useState('')
  const [authError, setAuthError] = useState(() => new URLSearchParams(window.location.search).get('auth') === 'failed' ? 'Google sign-in was cancelled or could not be completed. Please try again.' : '')
  const [authSubmitting, setAuthSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [publicProfileHandle, setPublicProfileHandle] = useState(profileHandleFromPath)
  const [view, setViewState] = useState(() => profileHandleFromPath() ? 'public-profile' : window.location.pathname === '/' ? (window.history.state?.dailyStreakView || 'dashboard') : 'not-found')
  const setView = (next) => {
    if (next === viewRef.current) return
    window.history.pushState({ dailyStreakView: next }, '', '/')
    setViewState(next)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }
  const goBack = () => {
    if (window.history.state?.dailyStreakView || window.history.state?.dailyStreakProfile) window.history.back()
    else {
      window.history.replaceState({ dailyStreakView: 'dashboard' }, '', '/')
      setPublicProfileHandle('')
      setViewState('dashboard')
    }
  }
  const viewRef = useRef(view)
  viewRef.current = view
  const [profileSocial, setProfileSocial] = useState({ followers: [], followerCount: 0, followingCount: 0 })
  const [toast, setToast] = useState('')
  const [dialog, setDialog] = useState('')
  const [editingChallenge, setEditingChallenge] = useState(null)
  const [activeChallenge, setActiveChallenge] = useState(null)
  const [challengeProgress, setChallengeProgress] = useState(null)
  const [challengeProgressLoading, setChallengeProgressLoading] = useState(false)
  const [challengeProgressError, setChallengeProgressError] = useState('')
  const [pendingGroup, setPendingGroup] = useState(null)
  const [leaderboardTab, setLeaderboardTab] = useState('Weekly')
  const [commentInputs, setCommentInputs] = useState({})
  const [selectedPostId, setSelectedPostId] = useState(null)
  const [postMenuId, setPostMenuId] = useState(null)
  const [pendingDeletePost, setPendingDeletePost] = useState(null)
  const [postDeleting, setPostDeleting] = useState(false)
  const [focusing, setFocusing] = useState([])
  const [leaderboardRows, setLeaderboardRows] = useState([])
  const [search, setSearch] = useState('')
  const [newChallenge, setNewChallenge] = useState({ title: '', category: 'Wellness', detail: '', duration: '7 days' })
  const [challengeSubmitting, setChallengeSubmitting] = useState(false)
  const [pendingDeleteChallenge, setPendingDeleteChallenge] = useState(null)
  const [challengeDeleting, setChallengeDeleting] = useState(false)
  const [newGroup, setNewGroup] = useState({ name: '', topic: '', visibility: 'public' })
  const [joinInviteCode, setJoinInviteCode] = useState('')
  const [groupSubmitting, setGroupSubmitting] = useState(false)
  const [timerOpen, setTimerOpen] = useState(true)
  const [passwordError, setPasswordError] = useState('')
  const [passwordSubmitting, setPasswordSubmitting] = useState(false)
  const [pendingSessionToEnd, setPendingSessionToEnd] = useState(null)
  const [clockNow, setClockNow] = useState(Date.now())
  const completedSessionRef = useRef(null)
  const sharingSessionRef = useRef(null)
  const startingSessionRef = useRef(false)
  const audioContextRef = useRef(null)

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    delete root.dataset.palette
    delete root.dataset.font
    ;['--custom-canvas','--custom-surface','--custom-ink','--custom-accent'].forEach((property) => root.style.removeProperty(property))
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#121212' : '#F7F8F4')
  }, [theme])
  useEffect(() => {
    const syncLocation = () => {
      const handle = profileHandleFromPath()
      setPublicProfileHandle(handle)
      if (handle) {
        setViewState('public-profile')
      } else if (window.location.pathname === '/') {
        // Restore the in-app screen that was open before visiting a profile.
        // This makes the browser back button behave like normal app navigation.
        setViewState(window.history.state?.dailyStreakView || 'dashboard')
      } else {
        setViewState('not-found')
      }
    }
    const handleProfileNavigation = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const anchor = event.target.closest?.('a[href]')
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return
      const destination = new URL(anchor.href, window.location.href)
      if (destination.origin !== window.location.origin || !/^\/profile\/[^/]+\/?$/.test(destination.pathname)) return
      const handle = (() => {
        try { return decodeURIComponent(destination.pathname.split('/')[2]).replace(/^@/, '') } catch { return '' }
      })()
      if (!handle) return
      event.preventDefault()
      if (destination.pathname !== window.location.pathname) {
        window.history.pushState({ dailyStreakProfile: true }, '', destination.pathname)
      }
      setPublicProfileHandle(handle)
      setView('public-profile')
      setProfileSocial({ followers: [], followerCount: 0, followingCount: 0 })
      window.scrollTo({ top: 0, behavior: 'auto' })
    }
    window.addEventListener('popstate', syncLocation)
    document.addEventListener('click', handleProfileNavigation)
    return () => {
      window.removeEventListener('popstate', syncLocation)
      document.removeEventListener('click', handleProfileNavigation)
    }
  }, [])
  const toggleTheme = () => setTheme((current) => current === 'dark' ? 'light' : 'dark')

  const notify = (message) => setToast(message)
  const closeDialog = () => setDialog('')
  const handlePasswordChange = async (event) => {
    event.preventDefault()
    setPasswordError('')
    setPasswordSubmitting(true)
    const form = event.currentTarget
    const password = form.elements.password.value
    if (password !== form.elements.confirmPassword.value) {
      setPasswordError('The passwords do not match.')
      setPasswordSubmitting(false)
      return
    }
    try {
      await apiRequest('/api/auth/password', { method: 'POST', body: { password } })
      form.reset()
      closeDialog()
      notify('Your password has been changed.')
    } catch (error) {
      setPasswordError(error.message)
    } finally {
      setPasswordSubmitting(false)
    }
  }
  const todayKey = getDateKey()
  const todayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()).toUpperCase()
  const refreshAccount = async () => {
    const data = await apiRequest('/api/progress')
    setProfile(data.profile)
    setChallenges(data.challenges)
    setActivityDays(Array.isArray(data.activityDays) ? data.activityDays : [])
    setProofNotes(data.challenges.filter((item) => item.proofNote).map((item) => ({
      id: `${item.id}-${item.checkedInOn || 'previous'}`,
      challengeId: item.id,
      date: item.checkedInOn,
      note: item.proofNote,
    })))
    
    setSignedIn(true)
    return data
  }
  const refreshCommunity = async (mode = feedMode) => {
    const data = await apiRequest(`/api/community?feed=${mode}`)
    setPosts(data.posts)
    setCommunityCursor(data.nextCursor || null)
    setFocusing(data.focusing.map((person) => ({ ...person, endsAt: new Date(person.endsAt).getTime() })))
  }
  const refreshFocusing = async () => {
    const data = await apiRequest('/api/community?focusOnly=1')
    setFocusing((data.focusing || []).map(person => ({ ...person, endsAt: new Date(person.endsAt).getTime() })))
  }
  const loadMoreCommunity = async () => {
    if (!communityCursor || communityLoadingMore) return
    setCommunityLoadingMore(true)
    try {
      const data = await apiRequest(`/api/community?feed=${feedMode}&cursor=${encodeURIComponent(communityCursor)}`)
      setPosts(current => [...current, ...data.posts.filter(post => !current.some(existing => existing.id === post.id))])
      setCommunityCursor(data.nextCursor || null)
    } catch (error) { notify(`More posts could not be loaded: ${error.message}`) }
    finally { setCommunityLoadingMore(false) }
  }
  const refreshLeaderboard = async (range = leaderboardTab) => {
    const rangeKey = range === 'Weekly' ? 'weekly' : range === 'Monthly' ? 'monthly' : 'all'
    const { leaderboard: rows } = await apiRequest(`/api/leaderboard?range=${rangeKey}`)
    setLeaderboardRows(rows)
  }
  const refreshGroups = async () => {
    const { groups: rows } = await apiRequest('/api/groups')
    setGroups(rows)
    return rows
  }
  const refreshFollowing = async () => {
    const data = await apiRequest('/api/follows')
    setFollowing(data.following || [])
    setProfileSocial({
      followers: data.followers || [],
      followerCount: Number(data.followerCount || 0),
      followingCount: Number(data.followingCount || 0),
    })
    setIncomingFollowRequests(data.incomingRequests || [])
    setOutgoingFollowRequests(data.outgoingRequests || [])
    return data.following || []
  }
  const searchCommunityPeople = async (event) => {
    event?.preventDefault()
    const query = peopleSearch.trim()
    if (query.length < 2) { setPeopleResults([]); return }
    try {
      const data = await apiRequest(`/api/follows?search=${encodeURIComponent(query)}`)
      setPeopleResults(data.people || [])
    } catch (error) { notify(`People search failed: ${error.message}`) }
  }
  const respondToFollowRequest = async (requestId, action) => {
    try {
      await apiRequest('/api/follows', { method: 'POST', body: { action, requestId } })
      await Promise.all([refreshFollowing(), refreshCommunity(feedMode)])
      notify(action === 'accept' ? 'Follow request accepted.' : 'Follow request declined.')
    } catch (error) { notify(error.message) }
  }
  const refreshNotifications = async () => {
    try {
      const data = await apiRequest('/api/notifications')
      setActivityNotifications(data.notifications || [])
      setNotificationError('')
    } catch (error) { setNotificationError(error.message) }
  }
  const markActivityRead = async (ids, all = false) => {
    try {
      const data = await apiRequest('/api/notifications', { method: 'POST', body: { action: 'read', ids, all } })
      setActivityNotifications(data.notifications || [])
      setNotificationError('')
    } catch (error) { setNotificationError(error.message) }
  }
  const openNotifications = () => {
    if (!notificationsOpen) { refreshNotifications(); refreshFollowing().catch(error => setNotificationError(error.message)) }
    setNotificationsOpen((open) => !open)
  }
  const markFollowRequestRead = async (requestId) => {
    const request = incomingFollowRequests.find((item) => item.id === requestId)
    if (!request || request.readAt) return
    setNotificationsLoading(true)
    try {
      await apiRequest('/api/follows', { method: 'POST', body: { action: 'mark-read', requestIds: [requestId] } })
      setIncomingFollowRequests((current) => current.map((item) => item.id === requestId ? { ...item, readAt: new Date().toISOString() } : item))
    } catch (error) {
      notify(`This notification could not be marked as read: ${error.message}`)
    } finally {
      setNotificationsLoading(false)
    }
  }
  useEffect(() => {
    setNotificationsOpen(false)
  }, [view])
  useEffect(() => {
    if (!notificationsOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setNotificationsOpen(false)
    }
    const onPointerDown = (event) => {
      if (!event.target.closest?.('.notification-wrap')) setNotificationsOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [notificationsOpen])
  const refreshAchievements = async () => {
    const { achievements: rows } = await apiRequest('/api/achievements')
    setAchievements(rows)
    refreshNotifications()
    return rows
  }
  const refreshProfileCalendar = async () => {
    setCalendarLoading(true)
    setCalendarError('')
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
      // Use the dedicated calendar section, whose query parsing is URL-based
      // and independent of platform-specific req.query behavior.
      const data = await apiRequest(`/api/profile-data?section=calendar&timeZone=${encodeURIComponent(timeZone)}`)
      const activity = Array.isArray(data.activity) ? data.activity : []
      const activityDates = Array.isArray(data.activityDates) ? data.activityDates : []
      const normalizedActivity = activity
        .map((item) => ({
          date: String(item.date || '').slice(0, 10),
          sessionCount: Math.max(0, Number(item.sessionCount) || 0),
        }))
        .filter((item) => /^\d{4}-\d{2}-\d{2}$/.test(item.date))
      const normalizedDates = [...new Set([
        ...activityDates.map((date) => String(date || '').slice(0, 10)),
        ...normalizedActivity.map((item) => item.date),
      ])].filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
      const normalizedCounts = new Map(normalizedActivity.map((item) => [item.date, item.sessionCount]))
      const normalized = {
        ...data,
        activity: normalizedDates.map((date) => ({
          date,
          // A date returned by the server is an activity day even if an
          // older API response omitted its sessionCount field.
          sessionCount: Math.max(1, normalizedCounts.get(date) || 0),
        })),
        activityDates: normalizedDates,
        stats: { ...(data.stats || {}), activeDays: normalizedDates.length },
      }
      setProfileCalendar(normalized)
      return normalized
    } catch (error) {
      setCalendarError(error.message || 'Could not load your activity calendar.')
      throw error
    } finally {
      setCalendarLoading(false)
    }
  }

  const refreshProfileProgress = async (page = 0, append = false) => {
    if (append) setProfileLoadingMore(true)
    else setProfileLoading(true)
    setProfileError('')
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
      const data = await apiRequest(`/api/profile-data?section=progress&sessionsPage=${page}&timeZone=${encodeURIComponent(timeZone)}`)
      setProfile((current) => ({ ...current, ...data.profile }))
      setProfileProgress((current) => append && current
        ? { ...data, sessions: [...current.sessions, ...data.sessions] }
        : data)
      setProfileError(data.sectionErrors?.length ? data.sectionErrors.join(' ') : '')
      return data
    } catch (error) {
      setProfileError(error.message || 'Could not load your lifetime progress.')
      throw error
    } finally {
      setProfileLoading(false)
      setProfileLoadingMore(false)
    }
  }

  useEffect(() => {
    let active = true
    const restoreSession = async () => {
      try {
        const { user } = await apiRequest('/api/auth/me')
        if (!active) return
        if (user) {
          await refreshAccount()
          if (!active) return
          refreshCommunity().catch((error) => {
            if (active) notify(`Community could not be loaded: ${error.message}`)
          })
          refreshLeaderboard('Weekly').catch((error) => {
            if (active) notify(`Leaderboard could not be loaded: ${error.message}`)
          })
        }
        if (active) setBackendStatus('ready')
      } catch (error) {
        if (active) {
          setBackendError(error.message || 'Could not restore your session.')
          setBackendStatus('unavailable')
        }
      }
    }
    void restoreSession()
    return () => { active = false }
  }, [])
  const openChallenge = async (challenge) => {
    setActiveChallenge(challenge)
    setChallengeProgress(null)
    setChallengeProgressError('')
    setChallengeProgressLoading(true)
    setDialog('challenge')
    try {
      const data = await apiRequest('/api/challenges/' + encodeURIComponent(challenge.id))
      setChallengeProgress(data)
    } catch (error) {
      setChallengeProgressError(error.message || 'Could not load this challenge’s progress.')
    } finally {
      setChallengeProgressLoading(false)
    }
  }
  const joinChallenge = async (item) => {
    try {
      await apiRequest('/api/challenges/join', { method: 'POST', body: { challengeId: item.id } })
      await refreshAccount()
      const joinedChallenge = { ...item, joined: true }
      notify(`You're in! ${item.title} added to your path.`)
      await openChallenge(joinedChallenge)
    } catch (error) {
      notify(error.message)
    }
  }
  const startSession = (item) => {
    if (activeSession || startingSessionRef.current) {
      if (activeSession) notify(activeSession.status === 'completed' ? 'Continue from your completed session before starting another.' : 'Finish or give up your current session first.')
      return
    }
    const challenge = challenges.find((entry) => entry.id === item.id) || item
    if (challenge.completed) return
    // Multiple focus sessions are allowed for the same challenge each day.
    // Challenge-day progress and daily XP are still awarded only once per calendar day.
    setPendingSessionChallenge(challenge)
    setSelectedSessionMinutes(60)
    setCustomSessionLength(false)
    setDialog('session-duration')
  }
  const beginSession = async () => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!audioContextRef.current && AudioContextClass) {
      try { audioContextRef.current = new AudioContextClass() } catch { /* Sound is a progressive enhancement. */ }
    }
    if (audioContextRef.current?.state === 'suspended') audioContextRef.current.resume().catch(() => {})
    const challenge = pendingSessionChallenge
    if (!challenge || startingSessionRef.current) return
    startingSessionRef.current = true
    try {
      if (!challenge.joined) {
        await apiRequest('/api/challenges/join', { method: 'POST', body: { challengeId: challenge.id } })
        await refreshAccount()
      }
      const { session } = await apiRequest('/api/sessions', { method: 'POST', body: { challengeId: challenge.id, durationMinutes: selectedSessionMinutes } })
      completedSessionRef.current = null
      setActiveSession(toClientSession(session))
      setTimerOpen(true)
      setPendingSessionChallenge(null)
      setDialog('')
      notify(`Your ${selectedSessionMinutes}-minute session for ${challenge.title} has started.`)
    } catch (error) {
      notify(error.message)
    } finally {
      startingSessionRef.current = false
    }
  }
  const pauseResumeSession = async (session) => {
    if (!session || !['running', 'paused'].includes(session.status) || sessionActionBusy) return
    setSessionActionBusy(true)
    try {
      const action = session.status === 'paused' ? 'resume' : 'pause'
      const { session: updated } = await apiRequest(`/api/sessions/${session.id}`, {
        method: 'PATCH',
        body: { action },
      })
      setActiveSession(toClientSession(updated))
      setClockNow(Date.now())
      notify(action === 'pause' ? 'Timer paused. Your focus time is safe.' : 'You’re back. Let’s focus.')
    } catch (error) {
      notify(error.message || 'The timer could not be updated. Please try again.')
    } finally {
      setSessionActionBusy(false)
    }
  }
  const requestEndSession = (session) => {
    if (session?.id !== activeSession?.id || !['running', 'paused'].includes(session.status)) return
    setPendingSessionToEnd(session)
  }
  const giveUpSession = requestEndSession
  const confirmEndSession = async (session) => {
    if (session?.id !== activeSession?.id || !['running', 'paused'].includes(session.status)) return
    try {
      await apiRequest(`/api/sessions/${session.id}`, { method: 'DELETE' })
      setPendingSessionToEnd(null)
      setActiveSession(null)
      setTimerOpen(false)
      notify('Session ended early. No XP or challenge progress was added.')
    } catch (error) {
      notify(error.message)
    }
  }
  const continueSession = async () => {
    const session = activeSession
    if (session?.status === 'completed') {
      try {
        await apiRequest(`/api/sessions/${session.id}`, { method: 'POST' })
      } catch (error) {
        // The session rewards are already saved when the celebration appears.
        // Always let the user dismiss the celebration, even if dismissal sync fails.
        notify(`Session saved. The close action could not sync yet: ${error.message}`)
      }
    }
    if (activeChallenge?.id === session?.challengeId) {
      try {
        const data = await apiRequest('/api/challenges/' + encodeURIComponent(session.challengeId))
        setChallengeProgress(data)
      } catch (error) {
        notify('Session saved, but challenge stats could not refresh: ' + error.message)
      }
    }
    if (view === 'profile') { refreshProfileProgress().catch(() => {}); refreshProfileCalendar().catch(() => {}) }
    setActiveSession(null)
    setTimerOpen(false)
  }
  const selectSessionPhoto = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Choose a JPEG, PNG, or WebP image for your highlight.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Choose an image smaller than 2 MB for this highlight.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setActiveSession((current) => current?.status === 'completed' ? { ...current, photo: reader.result } : current)
    reader.onerror = () => notify('The photo could not be read. Please choose another one.')
    reader.readAsDataURL(file)
  }
  const shareSessionPhoto = async () => {
    const session = activeSession
    if (!session?.photo || session.status !== 'completed' || sharingSessionRef.current === session.id) return
    sharingSessionRef.current = session.id
    setSharingSessionId(session.id)
    setSessionShareError('')
    const challenge = challenges.find((item) => item.id === session.challengeId)
    try {
      await apiRequest('/api/community', {
        method: 'POST',
        body: {
          sessionId: session.id,
          text: `Session complete! I showed up for ${challenge?.title || session.challengeTitle}.`,
          photoData: session.photo,
        },
      })
      // The post is committed. A feed refresh failure must not turn success into a retry.
      setActiveSession(null)
      setView('community')
      try {
        await refreshCommunity()
        notify('Posted! Your session highlight is now in Community.')
      } catch {
        notify('Your post was shared. The Community feed could not refresh just yet.')
      }
    } catch (error) {
      setSessionShareError(error.message || 'Your post could not be shared. Please try again.')
    } finally {
      sharingSessionRef.current = null
      setSharingSessionId(null)
    }
  }
  const toggleLike = async (post) => {
    const desiredLiked = !post.liked
    setPosts(current => current.map(item => item.id === post.id ? { ...item, liked: desiredLiked, likes: Math.max(0, item.likes + (desiredLiked ? 1 : -1)) } : item))
    try {
      const { liked, likes } = await apiRequest('/api/community/likes', {
        method: 'POST',
        body: { postId: post.id, liked: desiredLiked },
      })
      setPosts(current => current.map(item => item.id === post.id ? { ...item, liked, likes } : item))
    } catch (error) {
      setPosts(current => current.map(item => item.id === post.id ? { ...item, liked: post.liked, likes: post.likes } : item))
      notify(error.message)
    }
  }
  const addComment = async (event, post) => {
    event.preventDefault()
    const text = commentInputs[post.id]?.trim()
    if (!text) return
    try {
      const { comment } = await apiRequest('/api/community/comments', {
        method: 'POST',
        body: { postId: post.id, text },
      })
      setPosts((current) => current.map((item) => item.id === post.id
        ? { ...item, comments: [...item.comments, comment] }
        : item))
      setCommentInputs((current) => ({ ...current, [post.id]: '' }))
    } catch (error) {
      notify(error.message)
    }
  }
  const shareWin = async (event) => {
    event.preventDefault()
    const text = event.currentTarget.elements.win.value.trim()
    if (!text) return
    try {
      await apiRequest('/api/community', { method: 'POST', body: { text } })
      await refreshCommunity()
      closeDialog()
      setView('community')
      notify('Your win is on the community board!')
    } catch (error) {
      setFormError(error.message)
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setClockNow(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!activeSession || !['running', 'completing'].includes(activeSession.status)) return undefined
    const updateClock = () => setClockNow(Date.now())
    updateClock()
    const timer = window.setInterval(updateClock, 1000)
    return () => window.clearInterval(timer)
  }, [activeSession?.id, activeSession?.status])

  useEffect(() => {
    if (!focusing.length) return undefined
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [focusing.length])

  useEffect(() => {
    if (!signedIn) return undefined
    let active = true
    let polling = false
    let hasReportedError = false
    const pollSession = async () => {
      if (polling) return
      polling = true
      try {
        const { session } = await apiRequest('/api/sessions')
        if (!active || !session) return
        if (session.status === 'completed') {
          if (completedSessionRef.current === session.id) return
          completedSessionRef.current = session.id
          playCelebrationSound(audioContextRef.current)
          const streakBefore = profile.streak
          const data = await refreshAccount()
          // Keep the profile's activity calendar in sync as soon as a session completes.
          refreshProfileProgress().catch(() => {})
          refreshProfileCalendar().catch(() => {})
          if (!active) return
          setTimerOpen(false)
          setActiveSession({
            ...toClientSession(session),
            status: 'completed',
            streakBefore,
            streakAfter: data.profile.streak,
          })
          notify('Session complete! Your streak and challenge progress are updated.')
        } else {
          setActiveSession(toClientSession(session))
        }
        hasReportedError = false
      } catch (error) {
        if (!hasReportedError && active) notify(`Could not sync your session: ${error.message}`)
        hasReportedError = true
      } finally {
        polling = false
      }
    }
    void pollSession()
    const interval = window.setInterval(pollSession, 5000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [signedIn])

  useEffect(() => {
    if (!signedIn || !['community', 'groups'].includes(view)) return undefined
    let active = true
    const pollCommunity = () => refreshFocusing().catch((error) => {
      if (active) notify(`Could not refresh who is focusing: ${error.message}`)
    })
    void refreshCommunity(feedMode).catch((error) => {
      if (active) notify(`Could not refresh the community: ${error.message}`)
    })
    void pollCommunity()
    const interval = window.setInterval(pollCommunity, 5000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [signedIn, view, feedMode])

  useEffect(() => {
    if (!signedIn) { setIncomingFollowRequests([]); return undefined }
    refreshFollowing().catch(() => {})
    const interval = window.setInterval(() => refreshFollowing().catch(() => {}), 15000)
    return () => window.clearInterval(interval)
  }, [signedIn])

  useEffect(() => {
    if (!signedIn || !['community', 'groups', 'profile'].includes(view)) return undefined
    let active = true
    const loadSocialState = view === 'groups' ? refreshGroups : refreshFollowing
    loadSocialState().catch((error) => {
      if (active) notify(`Could not load ${view === 'groups' ? 'groups' : 'following'}: ${error.message}`)
    })
    const requestPoll = view === 'community'
      ? window.setInterval(() => refreshFollowing().catch(() => {}), 15000)
      : null
    return () => {
      active = false
      if (requestPoll) window.clearInterval(requestPoll)
    }
  }, [signedIn, view])

  useEffect(() => {
    if (!signedIn || view !== 'profile') return undefined
    let active = true
    // Refresh activity after local midnight so the rolling 12-month calendar
    // stays aligned with the user's current day while the profile is open.
    let lastLocalDate = new Date().toLocaleDateString()
    refreshProfileProgress().catch(() => {})
    refreshProfileCalendar().catch(() => {})
    refreshAchievements().catch((error) => {
      if (active) notify(`Could not load achievements: ${error.message}`)
    })
    const midnightRefresh = window.setInterval(() => {
      const currentLocalDate = new Date().toLocaleDateString()
      if (currentLocalDate !== lastLocalDate) {
        lastLocalDate = currentLocalDate
        refreshProfileProgress().catch(() => {})
        refreshProfileCalendar().catch(() => {})
      }
    }, 30000)
    return () => {
      active = false
      window.clearInterval(midnightRefresh)
    }
  }, [signedIn, view])

  useEffect(() => {
    if (!signedIn || view !== 'leaderboard') return undefined
    let active = true
    refreshLeaderboard().catch((error) => {
      if (active) notify(`Could not load the leaderboard: ${error.message}`)
    })
    return () => { active = false }
  }, [signedIn, view, leaderboardTab])
  const addChallenge = async (event) => {
    event.preventDefault()
    if (challengeSubmitting) return
    const title = newChallenge.title.trim()
    if (!title) {
      setFormError('Give your challenge a name first.')
      return
    }
    setFormError('')
    setChallengeSubmitting(true)
    try {
      if (editingChallenge && activeSession?.challengeId === editingChallenge.id) {
        setFormError('End your active focus session before editing this challenge.')
        return
      }
      const { challenge } = await apiRequest(
        editingChallenge ? `/api/challenges/${encodeURIComponent(editingChallenge.id)}` : '/api/challenges',
        {
        method: editingChallenge ? 'PATCH' : 'POST',
        body: {
          title,
          category: newChallenge.category,
          detail: newChallenge.detail.trim(),
          durationDays: Number(newChallenge.duration.split(' ')[0]),
        },
      })
      setChallenges((current) => editingChallenge
        ? current.map((item) => item.id === challenge.id ? challenge : item)
        : [challenge, ...current.filter((item) => item.id !== challenge.id)])
      const wasEditing = Boolean(editingChallenge)
      setNewChallenge({ title: '', category: 'Wellness', detail: '', duration: '7 days' })
      setEditingChallenge(null)
      closeDialog()
      if (!wasEditing) setView('challenges')
      notify(wasEditing ? 'Challenge updated. Your progress is unchanged.' : 'Your challenge is ready. Let’s make it stick!')
      refreshAccount().catch((error) => notify(`Challenge ${wasEditing ? 'updated' : 'created'}, but your account view could not refresh: ${error.message}`))
    } catch (error) {
      setFormError(error.message)
    } finally {
      setChallengeSubmitting(false)
    }
  }
  const editChallenge = (challenge) => {
    if (activeSession?.challengeId === challenge.id) {
      notify('End your active focus session before editing this challenge.')
      return
    }
    setEditingChallenge(challenge)
    setNewChallenge({
      title: challenge.title,
      category: challenge.category,
      detail: challenge.description || challenge.detail || '',
      duration: `${Number.parseInt(challenge.duration, 10) || 7} days`,
    })
    setFormError('')
    setDialog('create-challenge')
  }
  const deleteChallenge = async () => {
    const challenge = pendingDeleteChallenge
    if (!challenge || challengeDeleting) return
    if (activeSession?.challengeId === challenge.id) {
      notify('End your active focus session before deleting this challenge.')
      return
    }
    setChallengeDeleting(true)
    try {
      await apiRequest(`/api/challenges/${encodeURIComponent(challenge.id)}`, { method: 'DELETE' })
      setChallenges((current) => current.filter((item) => item.id !== challenge.id))
      setProofNotes((current) => current.filter((item) => item.challengeId !== challenge.id))
      setActiveChallenge((current) => current?.id === challenge.id ? null : current)
      setPendingDeleteChallenge(null)
      if (dialog === 'challenge') closeDialog()
      notify('Challenge deleted. Its progress and check-ins were removed too.')
    } catch (error) {
      notify(error.message)
    } finally {
      setChallengeDeleting(false)
    }
  }
  const addGroup = async (event) => {
    event.preventDefault()
    if (groupSubmitting) return
    const name = newGroup.name.trim()
    if (name.length < 2) {
      setFormError('Group name must be at least 2 characters.')
      return
    }
    setFormError('')
    setGroupSubmitting(true)
    try {
      const { group } = await apiRequest('/api/groups', {
        method: 'POST',
        body: { name, topic: newGroup.topic.trim(), visibility: newGroup.visibility },
      })
      if (!group?.id) throw new Error('The group was created but the server did not return its details. Refresh Groups to check it.')
      setGroups((current) => [group, ...current.filter((item) => item.id !== group.id)])
      setNewGroup({ name: '', topic: '', visibility: 'public' })
      setSelectedStudyGroup(group)
      setView('study-room')
      closeDialog()
      notify(newGroup.visibility === 'private' ? 'Private study room created. Share its invitation code with your members.' : 'Public study room created. You can invite anyone to join.')
      refreshGroups().catch((error) => notify(`Room created, but the group list could not refresh: ${error.message}`))
    } catch (error) {
      setFormError(error.message)
      notify(error.message)
    } finally {
      setGroupSubmitting(false)
    }
  }
  const joinGroup = async (group) => {
    try {
      await apiRequest('/api/groups', { method: 'POST', body: { groupId: group.id } })
      const rows = await refreshGroups()
      const joinedGroup = rows.find((item) => item.id === group.id) || { ...group, joined: true }
      setSelectedStudyGroup(joinedGroup)
      setView('study-room')
      notify(`Welcome to ${group.name}. Your study room is ready.`)
    } catch (error) {
      notify(error.message)
    }
  }
  const joinPrivateGroup = async (event) => {
    event.preventDefault()
    const inviteCode = joinInviteCode.trim().toUpperCase()
    if (!inviteCode) return
    try {
      const result = await apiRequest('/api/groups', { method: 'POST', body: { inviteCode } })
      setJoinInviteCode('')
      const rows = await refreshGroups()
      const joinedGroup = rows.find((item) => item.id === result.groupId)
      if (!joinedGroup) throw new Error('You joined successfully, but the group could not be loaded. Refresh Groups and try opening its room.')
      setSelectedStudyGroup(joinedGroup)
      setView('study-room')
      notify('You joined the private study group. Welcome to the room.')
    } catch (error) { notify(error.message) }
  }
  const leaveGroup = async (group) => {
    if (!group) return false
    try {
      await apiRequest('/api/groups', { method: 'DELETE', body: { groupId: group.id } })
      await refreshGroups()
      setPendingGroup(null)
      setSelectedStudyGroup(null)
      setView('groups')
      closeDialog()
      notify(`You left ${group.name}.`)
      return true
    } catch (error) {
      notify(error.message || 'The study room could not be left. Please try again.')
      return false
    }
  }
  const toggleFollow = async (handle) => {
    const isFollowing = following.includes(handle)
    const pending = outgoingFollowRequests.find(request => request.handle === handle)
    try {
      if (pending) {
        await apiRequest('/api/follows', { method: 'POST', body: { action: 'cancel', requestId: pending.id } })
        notify('Follow request cancelled.')
      } else {
        const result = await apiRequest('/api/follows', { method: isFollowing ? 'DELETE' : 'POST', body: { handle } })
        if (result.requestPending) notify('Follow request sent. They can approve or decline it.')
        else notify(isFollowing ? 'You unfollowed this account.' : 'You are now following this account.')
      }
      await refreshFollowing()
      if (peopleSearch.trim().length >= 2) {
        const updated = await apiRequest(`/api/follows?search=${encodeURIComponent(peopleSearch.trim())}`)
        setPeopleResults(updated.people || [])
      }
      await refreshCommunity(feedMode)
    } catch (error) { notify(error.message) }
  }
  const deleteCommunityPost = async () => {
    const post = pendingDeletePost
    if (!post || postDeleting) return
    setPostDeleting(true)
    try {
      await apiRequest('/api/community', { method: 'DELETE', body: { postId: post.id } })
      setPosts((current) => current.filter((item) => item.id !== post.id))
      setSelectedPostId((current) => current === post.id ? null : current)
      setPostMenuId(null)
      setPendingDeletePost(null)
      notify('Your post has been deleted.')
    } catch (error) {
      notify(error.message || 'The post could not be deleted. Please try again.')
    } finally {
      setPostDeleting(false)
    }
  }
  const reportPost = async (post) => {
    setPostMenuId(null)
    try {
      await apiRequest('/api/community/actions', { method: 'POST', body: { action: 'report', postId: post.id, reason: 'community_guidelines' } })
      notify('Thanks for looking out for the community. Your report was sent.')
    } catch (error) {
      notify(error.message)
    }
  }
  const blockUser = async (post) => {
    setPostMenuId(null)
    try {
      await apiRequest('/api/community/actions', { method: 'POST', body: { action: 'block', handle: post.handle } })
      setPosts((current) => current.filter((item) => item.handle !== post.handle))
      setFocusing((current) => current.filter((item) => item.handle !== post.handle))
      setFollowing((current) => current.filter((item) => item !== post.handle))
      notify(`You won't see posts from ${post.name} anymore.`)
    } catch (error) {
      notify(error.message)
    }
  }
  const filteredChallenges = challenges.filter((item) => item.title.toLowerCase().includes(search.toLowerCase()))
  const handleSignOut = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })
      setSignedIn(false)
      setAuthScreen('welcome')
      setAuthError('')
      setProfile(emptyProfile)
      setProfileProgress(null)
      setProfileAvatarData('')
      setChallenges([])
      setActivityDays([])
      setPosts([])
      setFocusing([])
      setGroups([])
      setFollowing([])
      setIncomingFollowRequests([])
      setOutgoingFollowRequests([])
      setPeopleResults([])
      setPostMenuId(null)
      setAchievements(initialAchievements.map((badge) => ({ ...badge, unlocked: false })))
      setLeaderboardRows([])
      setActiveSession(null)
      completedSessionRef.current = null
      setProofNotes([])
      notify('You’re signed out. See you soon!')
    } catch (error) {
      notify(error.message)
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
          body: {
            name,
            username,
            bio: form.elements.bio.value.trim(),
            visibility: form.elements.visibility.value,
            avatarData: profileAvatarData || undefined,
          },
        })
        setProfile((current) => ({ ...current, ...user }))
        setProfileAvatarData('')
        closeDialog()
        refreshProfileProgress().catch(() => {})
        // Refresh member identity caches so the new photo appears throughout the app.
        Promise.allSettled([refreshCommunity(), refreshLeaderboard(), refreshGroups()])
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
  const pageTitle = view === 'study-room' ? (selectedStudyGroup?.name || 'Study room') : view === 'public-profile' ? 'Study profile' : view === 'settings' ? 'Account settings' : navigation.find((item) => item.id === view)?.label || (view === 'profile' ? 'Your profile' : 'Not found')
  const sessionRemainingMs = activeSession ? (activeSession.status === 'paused' ? Math.max(0, Number(activeSession.remainingSeconds) || 0) * 1000 : getRemainingMs(activeSession, clockNow)) : 0
  const openedChallenge = activeChallenge ? challenges.find((item) => item.id === activeChallenge.id) || activeChallenge : null

  function renderDashboard() {
    const joined = challenges.filter((item) => item.joined)
    const featured = joined.find((item) => !item.completed) || joined[0] || null
    const weekStart = new Date(clockNow)
    weekStart.setHours(0, 0, 0, 0)
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7))
    const weekDates = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weekStart)
      date.setDate(weekStart.getDate() + index)
      return date
    })
    const activeDaysThisWeek = weekDates.filter((date) => activityDays.includes(getDateKey(date))).length
    const activeChallenge = activeSession ? challenges.find((item) => item.id === activeSession.challengeId) : null
    const focusAction = () => {
      if (['running', 'paused'].includes(activeSession?.status) && activeChallenge) {
        openChallenge(activeChallenge)
        return
      }
      if (featured) {
        openChallenge(featured)
        return
      }
      setView('challenges')
    }
    const firstName = profile.name?.trim().split(/\s+/)[0] || 'there'
    const greetingHour = new Date(clockNow).getHours()
    const greeting = greetingHour < 12 ? 'Good morning' : greetingHour < 17 ? 'Good afternoon' : 'Good evening'
    const progressPercent = featured
      ? Math.min(100, Math.round((Number(featured.progress) / Math.max(1, Number.parseInt(featured.duration, 10) || 7)) * 100))
      : 0

    const hasSession = ['running', 'paused'].includes(activeSession?.status)
    return <div className="dashboard-focus">
      <header className="dashboard-welcome">
        <div><p>{greeting}</p><h1>{firstName}</h1></div>
      </header>
      <div className="dashboard-metrics" aria-label="Your progress">
        <button onClick={() => setView('profile')}><Flame size={20}/><strong>{profile.streak || 0}</strong><span>Day streak</span></button>
        <button onClick={() => setView('profile')}><Zap size={20}/><strong>{Number(profile.xp || 0).toLocaleString()}</strong><span>XP earned</span></button>
        <button onClick={() => setView('profile')}><ShieldCheck size={20}/><strong>{profile.level || 1}</strong><span>Level</span></button>
      </div>
      <section className="dashboard-action" aria-label="Next action">
        <div className="dashboard-action-copy">
          <span className="dashboard-kicker">{hasSession ? 'Current session' : featured && !featured.completed ? 'Next challenge' : 'Get started'}</span>
          <h2>{hasSession ? 'Resume your session' : featured && !featured.completed ? featured.title : 'Start a challenge'}</h2>
          <p>{hasSession ? 'Return to your focus session.' : featured && !featured.completed ? `${featured.progress || 0} of ${Number.parseInt(featured.duration, 10) || 7} days completed` : 'Choose a personal goal to begin.'}</p>
          {!hasSession && featured && !featured.completed && <div className="dashboard-hero-progress" role="progressbar" aria-label="Challenge progress" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progressPercent}%` }}/></div>}
        </div>
        <div className="dashboard-level-mark" aria-label={`Level ${profile.level || 1}`}><span>LV</span><strong>{profile.level || 1}</strong></div>
        <button className="dashboard-primary" onClick={() => {
          if (hasSession) { setTimerOpen(true); return }
          if (featured && !featured.completed) { startSession(featured); return }
          focusAction()
        }}>{hasSession ? 'Resume session' : featured && !featured.completed ? 'Start focus session' : 'Explore challenges'} <ArrowRight size={17}/></button>
      </section>
      {activeSession && ['running', 'completing'].includes(activeSession.status) && (
        <SessionCountdown session={activeSession} remainingMs={sessionRemainingMs} onGiveUp={requestEndSession} />
      )}
      <section className="dashboard-week">
        <div className="dashboard-section-head"><h2>This week</h2><button onClick={() => setView('profile')}>History <ArrowRight size={14}/></button></div>
        <div className="dashboard-week-count">{activeDaysThisWeek}/7 <span>active days</span></div>
        <div className="home-week-days">
          {weekDates.map((date, index) => {
            const key = getDateKey(date)
            const complete = activityDays.includes(key)
            const today = key === todayKey
            return <div className="home-week-day" key={key} aria-label={date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) + (complete ? ', activity recorded' : ', no activity recorded')}>
              <span>{['M', 'T', 'W', 'T', 'F', 'S', 'S'][index]}</span>
              <b className={complete ? 'is-complete' : today ? 'is-today' : ''}>{complete ? <Check size={15}/> : today ? <span/> : '·'}</b>
            </div>
          })}
        </div>
      </section>
      {joined.length > 0 && <section className="dashboard-challenges">
        <div className="dashboard-section-head"><h2>Your challenges</h2><button onClick={() => setView('challenges')}>View all <ArrowRight size={14}/></button></div>
        {joined.slice(0, 3).map(item => <button className="dashboard-challenge-row" key={item.id} onClick={() => openChallenge(item)}>
          <Target size={20}/><span><strong>{item.title}</strong><small>{item.completed ? 'Completed' : `${item.progress || 0} days completed`}</small><span className="dashboard-row-progress" aria-hidden="true"><span style={{ width: `${item.completed ? 100 : Math.min(100, Math.max(0, Number(item.progress || 0) / Math.max(1, Number.parseInt(item.duration, 10) || 7) * 100))}%` }}/></span></span><ChevronRight size={16}/>
        </button>)}
      </section>}
    </div>
  }

  function renderChallenges() {
    const scopedChallenges = filteredChallenges
    return <section className="challenges-flat">
      <div className="challenges-flat-actions">
        <button className="challenges-flat-new" onClick={() => { setEditingChallenge(null); setNewChallenge({ title: '', category: 'Wellness', detail: '', duration: '7 days' }); setFormError(''); setDialog('create-challenge') }}>
          <Plus size={16} /> Create challenge
        </button>
      </div>
      <div className="challenge-library-toolbar">
        <label className="search-field"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your challenges" aria-label="Search your challenges" /></label>
      </div>
      {scopedChallenges.length ? <div className="challenges-flat-list">{scopedChallenges.map((item) => <ChallengeCard challenge={item} key={item.id} onOpen={openChallenge} onJoin={joinChallenge} onStart={startSession} onGiveUp={requestEndSession} onEdit={editChallenge} onDelete={setPendingDeleteChallenge} session={activeSession} remainingMs={sessionRemainingMs} />)}</div>
        : <div className="empty-state"><span className="empty-icon ember-empty-mark">{search.trim() ? <Compass size={23} /> : <Ember mood="focused" />}</span><h2 className="font-display">{search.trim() ? 'No challenges match that search' : 'No challenges yet'}</h2><p>{search.trim() ? 'Try another name or clear your search.' : 'Create your first personal challenge to get started.'}</p>{search.trim() && <button className="button-outline" onClick={() => setSearch('')}>Clear search</button>}</div>}
    </section>
  }

  function compactPostTime(value) {
    const raw = String(value ?? '').trim()
    const match = raw.match(/^([\d,]+)\s*(minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|months?|years?)\s*(?:ago)?$/i)
    if (match) {
      const n = Number(match[1].replace(/,/g, ''))
      const unit = match[2].toLowerCase()
      const minutes = n * (unit.startsWith('min') || unit === 'm' ? 1 : unit.startsWith('h') ? 60 : unit.startsWith('d') ? 1440 : unit.startsWith('w') ? 10080 : unit.startsWith('month') ? 43200 : 525600)
      if (minutes < 1) return 'now'
      if (minutes < 60) return Math.floor(minutes) + 'm'
      if (minutes < 1440) return Math.floor(minutes / 60) + 'h'
      if (minutes < 43200) return Math.floor(minutes / 1440) + 'd'
      return new Date(Date.now() - minutes * 60000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    }
    return raw
  }

  function renderCommunity() {
    const selectedPost = posts.find((post) => post.id === selectedPostId)
    const openPost = (post) => setSelectedPostId(post.id)
    const handlePostCardKeyDown = (event, post) => {
      if (event.target !== event.currentTarget) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        openPost(post)
      }
    }
    return <>
      <div className="community-heading"><h1 className="font-display">Community</h1></div>
      <div className="community-discovery"><details open id="community-people" className="aside-card people-search-card"><summary aria-label="Search community"><Search size={18}/> <span>Search</span></summary><form onSubmit={searchCommunityPeople}><input value={peopleSearch} onChange={event => setPeopleSearch(event.target.value)} placeholder="Search by name or username…" aria-label="Search community members"/><button type="submit" aria-label="Search people"><Search size={16}/></button></form>{peopleResults.map(person => <div className="people-result-row" key={person.id}><a className="community-profile-avatar-link" href={`/profile/${encodeURIComponent(person.handle.replace(/^@/, ''))}`} aria-label={`Open ${person.name}'s study profile`}><Avatar initials={(person.name || '?').split(/\s+/).map(part => part[0]).join('').slice(0,2).toUpperCase()} src={person.avatarUrl} alt={`${person.name} profile photo`} size="small"/></a><span><strong><a href={`/profile/${encodeURIComponent(person.handle.replace(/^@/, ''))}`}>{person.name}</a></strong><small>{person.handle} · {person.visibility}</small></span><button type="button" className="follow-button" onClick={() => toggleFollow(person.handle)}>{person.following ? 'Following' : person.requestPending ? 'Requested' : outgoingFollowRequests.some(r => r.handle === person.handle) ? 'Requested' : 'Follow'}</button></div>)}{peopleSearch.trim().length >= 2 && peopleResults.length === 0 && <small className="people-search-empty">No matching members found.</small>}</details></div>
      <button type="button" className="community-fab" aria-label="Create a post" onClick={() => setDialog('share-win')}><Plus size={24} /></button>
      <div className="community-feed-tabs" role="tablist" aria-label="Community feed"><button type="button" role="tab" aria-selected={feedMode === 'for-you'} className={feedMode === 'for-you' ? 'active' : ''} onClick={() => setFeedMode('for-you')}>Explore</button><button type="button" role="tab" aria-selected={feedMode === 'following'} className={feedMode === 'following' ? 'active' : ''} onClick={() => setFeedMode('following')}>Following</button></div>
      <div className="community-layout">
        <div className="feed-column">{posts.map((post) => <article className="feed-card feed-card-interactive" key={post.id} tabIndex={0} aria-label={`Open post by ${post.name} and view comments`} onClick={(event) => { if (event.target.closest('button, input, textarea, form, a, [role="menu"]')) return; openPost(post) }} onKeyDown={(event) => handlePostCardKeyDown(event, post)}>
          <div className="feed-post-head"><a className="community-profile-avatar-link" href={`/profile/${encodeURIComponent(post.handle.replace(/^@/, ''))}`} aria-label={`Open ${post.name}'s study profile`}><Avatar initials={post.avatar} src={post.avatarUrl} alt={`${post.name}'s profile photo`} tone="lime" /></a><div className="feed-person"><a href={`/profile/${encodeURIComponent(post.handle.replace(/^@/, ''))}`}>{post.name}</a><span><a href={`/profile/${encodeURIComponent(post.handle.replace(/^@/, ''))}`}>{post.handle}</a> <i>·</i> {compactPostTime(post.time)}</span></div>{post.handle !== profile.username && <button className={`follow-button ${following.includes(post.handle) ? 'is-following' : ''}`} onClick={() => toggleFollow(post.handle)}>{following.includes(post.handle) ? 'Following' : 'Follow'}</button>}</div>
          <p className="feed-copy">{post.text}</p>{post.image && <img className="feed-highlight-image" src={post.image} alt={`${post.name}'s session highlight`} onClick={() => openPost(post)} />}
          {post.challenge && <span className="feed-challenge"><Target size={13} /> {post.challenge}</span>}
          <div className="feed-actions"><button aria-label={`${post.liked ? 'Unlike' : 'Like'} post, ${post.likes} likes`} className={post.liked ? 'liked' : ''} onClick={() => toggleLike(post)}><Heart size={19} fill={post.liked ? 'currentColor' : 'none'} /> {post.likes}</button><button aria-label={`Comments, ${post.comments.length} comments`} onClick={() => openPost(post)}><MessageCircle size={19} /> {post.comments.length}</button><div className="post-options-wrap"><button type="button" aria-label={`More options for ${post.name}'s post`} aria-expanded={postMenuId === post.id} onClick={() => setPostMenuId((current) => current === post.id ? null : post.id)}><MoreHorizontal size={18} /></button>{postMenuId === post.id && <div className="post-options-menu" role="menu">{post.handle === profile.username ? <button type="button" role="menuitem" className="challenge-menu-delete" onClick={() => { setPostMenuId(null); setPendingDeletePost(post) }}><Trash2 size={14} /> Delete post</button> : <><button type="button" role="menuitem" onClick={() => reportPost(post)}><ShieldCheck size={14} /> Report post</button><button type="button" role="menuitem" onClick={() => blockUser(post)}><X size={14} /> Block {post.name}</button></>}</div>}</div></div>
        </article>)}{posts.length === 0 && <div className="empty-state"><span className="empty-icon"><Users size={22} /></span><h2 className="font-display">{feedMode === 'following' ? 'Your Following feed is quiet' : 'Your community starts here'}</h2><p>{feedMode === 'following' ? 'Follow people or send a follow request to see their updates here.' : 'Share a win or celebrate a session highlight.'}</p></div>}</div>
        <aside className="community-aside">
          {incomingFollowRequests.length > 0 && <div className="aside-card follow-requests-card"><span className="eyebrow">FOLLOW REQUESTS · {incomingFollowRequests.length}</span>{incomingFollowRequests.map(request => <div className="follow-request-row" key={request.id}><a className="community-profile-avatar-link" href={`/profile/${encodeURIComponent(request.handle.replace(/^@/, ''))}`} aria-label={`Open ${request.name}'s study profile`}><Avatar initials={(request.name || '?').split(/\s+/).map(part => part[0]).join('').slice(0,2).toUpperCase()} src={request.avatarUrl} alt={`${request.name} profile photo`} size="small" /></a><span><strong><a href={`/profile/${encodeURIComponent(request.handle.replace(/^@/, ''))}`}>{request.name}</a></strong><small>{request.handle}</small></span><button type="button" aria-label={`Accept ${request.name}'s follow request`} onClick={() => respondToFollowRequest(request.id, 'accept')}><Check size={15}/></button><button type="button" aria-label={`Decline ${request.name}'s follow request`} onClick={() => respondToFollowRequest(request.id, 'decline')}><X size={15}/></button></div>)}</div>}
          
          {focusing.length > 0 && <div className="aside-card focus-now-card"><span className="eyebrow">FOCUSING NOW</span>{focusing.map((person) => <div className="focus-person" key={`${person.handle}-${person.endsAt}`}><a className="community-profile-avatar-link" href={`/profile/${encodeURIComponent(person.handle.replace(/^@/, ''))}`} aria-label={`Open ${person.name}'s study profile`}><Avatar initials={person.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()} src={person.avatarUrl} alt={`${person.name}'s profile photo`} size="small" /></a><span><strong><a href={`/profile/${encodeURIComponent(person.handle.replace(/^@/, ''))}`}>{person.name}</a></strong><small>{person.challenge}</small></span><b className="session-countdown">{formatCountdown(Math.max(0, person.endsAt - clockNow))}</b></div>)}</div>}

        </aside>
      </div>
      {communityCursor && <div className="community-load-more"><button type="button" className="button-outline" disabled={communityLoadingMore} onClick={loadMoreCommunity}>{communityLoadingMore ? 'Loading…' : 'Load more posts'}</button></div>}
      {selectedPost && <div className="post-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPostId(null) }}>
        <section className="post-detail-panel" role="dialog" aria-modal="true" aria-label="Post and comments">
          <header className="post-detail-header"><div><span className="eyebrow">COMMUNITY CONVERSATION</span><h2 className="font-display">Post</h2></div><button className="icon-btn" aria-label="Close post" onClick={() => setSelectedPostId(null)}><X size={19} /></button></header>
          <div className="post-detail-scroll">
            <div className="feed-post-head"><a className="community-profile-avatar-link" href={`/profile/${encodeURIComponent(selectedPost.handle.replace(/^@/, ''))}`} aria-label={`Open ${selectedPost.name}'s study profile`}><Avatar initials={selectedPost.avatar} src={selectedPost.avatarUrl} alt={`${selectedPost.name}'s profile photo`} /></a><div className="feed-person"><a href={`/profile/${encodeURIComponent(selectedPost.handle.replace(/^@/, ''))}`}>{selectedPost.name}</a><span><a href={`/profile/${encodeURIComponent(selectedPost.handle.replace(/^@/, ''))}`}>{selectedPost.handle}</a> · {compactPostTime(selectedPost.time)}</span></div></div>
            <p className="post-detail-copy">{selectedPost.text}</p>
            {selectedPost.image && <img className="post-detail-image" src={selectedPost.image} alt={`${selectedPost.name}'s session highlight`} />}
            {selectedPost.challenge && <span className="feed-challenge"><Target size={13} /> {selectedPost.challenge}</span>}
            <div className="post-detail-stats"><span><Heart size={15} fill={selectedPost.liked ? 'currentColor' : 'none'} /> {selectedPost.likes} likes</span><span><MessageCircle size={15} /> {selectedPost.comments.length} comments</span></div>
            <div className="post-detail-actions"><button className={selectedPost.liked ? 'liked' : ''} onClick={() => toggleLike(selectedPost)}><Heart size={19} fill={selectedPost.liked ? 'currentColor' : 'none'} /> {selectedPost.liked ? 'Liked' : 'Like'}</button><span>Join the conversation</span></div>
            <div className="post-detail-comments"><h3>Comments <span>{selectedPost.comments.length}</span></h3>
              {selectedPost.comments.length ? selectedPost.comments.map((comment, index) => <div className="post-detail-comment" key={`${selectedPost.id}-detail-${index}`}><a className="community-profile-avatar-link" href={comment.username ? `/profile/${encodeURIComponent(String(comment.username).replace(/^@/, ''))}` : undefined} aria-label={comment.username ? `Open ${comment.name}'s study profile` : `${comment.name}'s profile`}><Avatar initials={comment.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()} src={comment.avatarUrl} alt={`${comment.name}'s profile photo`} size="small" /></a><p><strong>{comment.username ? <a href={`/profile/${encodeURIComponent(String(comment.username).replace(/^@/, ''))}`}>{comment.name}</a> : comment.name}</strong><span>{comment.body}</span></p></div>) : <div className="post-detail-empty"><MessageCircle size={23} /><strong>No comments yet</strong><span>Start the conversation with a kind comment.</span></div>}
            </div>
          </div>
          <form className="post-detail-composer" onSubmit={(event) => addComment(event, selectedPost)}><Avatar initials={profile.avatar} src={profile.avatarUrl} alt="Your profile photo" size="small" /><input autoComplete="off" value={commentInputs[selectedPost.id] || ''} onChange={(event) => setCommentInputs((current) => ({ ...current, [selectedPost.id]: event.target.value }))} placeholder="Add a comment…" aria-label="Add a comment" /><button type="submit" aria-label="Send comment"><Send size={17} /></button></form>
        </section>
      </div>}
    </>
  }

  function renderLeaderboard() {
    const topThree = leaderboardRows.filter((person) => Number(person.rank) <= 3).sort((a, b) => Number(a.rank) - Number(b.rank)).filter((person, index, rows) => rows.findIndex((entry) => Number(entry.rank) === Number(person.rank)) === index)
    const podiumHandles = new Set(topThree.map((person) => person.handle))
    const remainingRows = leaderboardRows.filter((person) => !podiumHandles.has(person.handle))
    const currentUser = leaderboardRows.find((person) => person.you)
    const periodLabel = leaderboardTab === 'Weekly' ? 'This week' : leaderboardTab === 'Monthly' ? 'This month' : 'All time'
    const profileUrl = (person) => `/profile/${encodeURIComponent(person.handle.replace(/^@/, ''))}`
    return <>
      <div className="page-intro-row"><div><span className="eyebrow">REAL PROGRESS, SHARED</span><h1 className="font-display">Community leaderboard</h1><p>Celebrate the work you're putting in, one focus session at a time.</p></div></div>
      <div className="leaderboard-card leaderboard-upgraded">
        <div className="leaderboard-head"><div><h2 className="font-display">Standings</h2><p>{periodLabel} · Ranked by earned XP</p></div><div className="leader-tabs" role="group" aria-label="Leaderboard period">{['Weekly', 'Monthly', 'All time'].map((tab) => <button type="button" className={leaderboardTab === tab ? 'selected' : ''} aria-pressed={leaderboardTab === tab} key={tab} onClick={() => setLeaderboardTab(tab)}>{tab}</button>)}</div></div>
        {topThree.length > 0 && <section className="leaderboard-podium" aria-label="Top three students">{[2,1,3].map((rank) => { const person = topThree.find((entry) => Number(entry.rank) === rank); if (!person) return <div className={`podium-slot podium-empty podium-rank-${rank}`} key={rank} aria-hidden="true" />; return <div className={`podium-slot podium-rank-${rank}`} key={person.handle}><span className="podium-medal">{rank === 1 ? '👑' : rank === 2 ? '🥈' : '🥉'}</span><a href={profileUrl(person)} className="podium-avatar-link" aria-label={`Open ${person.name}'s study profile`}><Avatar initials={person.avatar} src={person.avatarUrl} alt={`${person.name}'s profile photo`} /></a><a className="podium-name" href={profileUrl(person)}>{person.name}</a><strong className="podium-xp">{person.xp.toLocaleString()} <small>XP</small></strong><span className="podium-base">#{person.rank}</span></div> })}</section>}
        {currentUser && <section className="leaderboard-personal" aria-label="Your leaderboard position"><div className="leaderboard-personal-top"><span className="eyebrow">YOUR POSITION</span><strong>#{currentUser.rank}</strong></div><div className="leaderboard-personal-bottom"><span>{currentUser.xp.toLocaleString()} XP earned {leaderboardTab === 'All time' ? 'in total' : leaderboardTab === 'Monthly' ? 'this month' : 'this week'}</span>{currentUser.xpToNext > 0 ? <small>{Number(currentUser.xpToNext).toLocaleString()} XP to catch the next rank</small> : <small>{Number(currentUser.rank) === 1 ? (Number(currentUser.tieCount) > 1 ? "You're tied for the lead!" : "You're leading the leaderboard!") : "You're tied at this XP score."}</small>}</div></section>}
        <div className="ranking-list"><div className="ranking-list-heading"><strong>Community rankings</strong><span>Top 50 + your position</span></div>{remainingRows.map((person) => <div className={`ranking-row ${person.you ? 'ranking-you' : ''}`} key={person.handle}><span className="rank-number">{person.rank}</span><a className="community-profile-avatar-link" href={profileUrl(person)} aria-label={`Open ${person.name}'s study profile`}><Avatar initials={person.avatar} src={person.avatarUrl} alt={`${person.name}'s profile photo`} /></a><span className="ranking-person"><strong><a href={profileUrl(person)}>{person.name}</a>{person.you && <i>YOU</i>}</strong><small><a href={profileUrl(person)}>{person.handle}</a></small></span><span className="ranking-streak"><Flame size={14} /> {person.streak} days</span><strong className="ranking-xp">{person.xp.toLocaleString()} <small>XP</small></strong></div>)}
          {leaderboardRows.length === 0 && <div className="empty-inline">No standings are available yet. Complete a focus session to start building your score.</div>}
        </div>
        <details className="leaderboard-rules"><summary>How rankings work</summary><p>Weekly and monthly standings count XP awarded through completed focus sessions during the current calendar period. All-time standings use lifetime XP. Equal XP scores share the same rank; ties are ordered consistently by lifetime XP and name. The week starts Monday, and the month starts on the first day.</p></details>
      </div>
    </>
  }

  function renderGroups() {
    const joinedCount = groups.filter((group) => group.joined).length
    return <><div className="page-intro-row"><div><span className="eyebrow">FIND YOUR PEOPLE</span><h1 className="font-display">Good things grow together</h1><p>Small, supportive circles to help your habits take root.</p></div><button className="button-lime" onClick={() => { setFormError(''); setDialog('create-group') }}><Plus size={17} /> Start a group</button></div>
      <div className="group-summary"><span className="group-summary-mark"><Users size={20} /></span><div><strong>{joinedCount} groups in your corner</strong><span>A little accountability makes a big difference.</span></div><span className="group-summary-count">{joinedCount}<small> joined</small></span></div>
      <form className="study-invite-form" onSubmit={joinPrivateGroup}><label htmlFor="study-invite-code">Have a private group code?</label><div><input id="study-invite-code" value={joinInviteCode} onChange={(event) => setJoinInviteCode(event.target.value.toUpperCase().slice(0, 8))} placeholder="8-character code" maxLength={8} /><button type="submit" disabled={joinInviteCode.trim().length !== 8}>Join private group</button></div></form>
      {focusing.length > 0 && <div className="group-note focus-group-note"><Clock3 size={20} /><span><strong>Focusing now</strong> {focusing.map((person) => `${person.name} · ${formatCountdown(Math.max(0, person.endsAt - clockNow))}`).join('  ·  ')}</span></div>}
      {groups.length ? <div className="groups-grid">{groups.map((group, index) => <article className={`group-card group-tone-${index % 4}`} key={group.id}><div className="group-card-head"><span className="group-emoji">{group.icon}</span><span className="group-members"><Users size={13} /> {group.members}/10 · {group.visibility === 'private' ? 'Private' : 'Public'}</span></div><h3 className="font-display">{group.name}</h3><p>{group.topic}</p>{group.joined && group.visibility === 'private' && group.inviteCode && <div className="group-invite-code"><span>INVITE CODE</span><strong>{group.inviteCode}</strong></div>}{group.joined && <button type="button" className="group-open-room" onClick={() => { setSelectedStudyGroup(group); setView('study-room') }}>Open study room <ArrowRight size={14} /></button>}<div className="group-card-bottom"><span className="group-member-count">{group.members} {group.members === 1 ? 'member' : 'members'}</span><button disabled={!group.joined && Number(group.members) >= 10} className={group.joined ? 'group-joined' : 'group-join'} onClick={() => { if (group.joined) { setPendingGroup(group); setDialog('leave-group'); return } joinGroup(group) }}>{group.joined ? <><Check size={14} /> Joined</> : <><Plus size={14} /> Join group</>}</button></div><div className="group-people"><button type="button" className="group-people-toggle" aria-expanded={expandedGroupId === group.id} onClick={() => setExpandedGroupId((current) => current === group.id ? null : group.id)}><Users size={14} /> {expandedGroupId === group.id ? 'Hide people' : 'See people'} <ChevronDown size={14} /></button>{expandedGroupId === group.id && <div className="group-people-list">{(group.people || []).length ? group.people.map((person) => <span className="group-person" key={person.username || person.name}><Avatar initials={(person.name || '?').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()} src={person.avatarUrl} alt={`${person.name}'s profile photo`} size="small" /><span><strong>{person.name}</strong><small>{person.username ? `@${String(person.username).replace(/^@/, '')}` : 'DailyStreak member'}</small></span></span>) : <span className="group-people-empty">Member details are not available yet.</span>}</div>}</div></article>)}</div> : <div className="empty-state"><span className="empty-icon"><Users size={22} /></span><h2 className="font-display">Your circle starts here</h2><p>Create a group or browse to find your people.</p></div>}
      <div className="group-note"><Flower2 size={20} /><span><strong>There’s room for every kind of growth.</strong> Whether you’re building, reading, moving, or simply finding your rhythm.</span></div>
    </>
  }

  function renderProfile() {
    const stats = profileProgress?.stats
    const achievementProgress = (badge) => {
      const sessionCount = Number(stats?.sessionCount || 0)
      const bestStreak = Number(profile.bestStreak || 0)
      const xp = Number(profile.xp || 0)
      const totalHours = Math.floor(Number(stats?.totalSeconds || 0) / 3600)
      const progressByKey = {
        'first-spark': [sessionCount, 1, 'session'],
        'week-warrior': [bestStreak, 7, 'day streak'],
        'focus-keeper': [sessionCount, 5, 'sessions'],
        'thirty-day-legend': [bestStreak, 30, 'day streak'],
        'century': [totalHours, 100, 'hours'],
        'xp-hunter': [xp, 1000, 'XP'],
      }
      const [current = 0, target = 1, unit = ''] = progressByKey[badge.key] || [badge.unlocked ? 1 : 0, 1, '']
      const percent = badge.unlocked ? 100 : Math.min(100, Math.round((current / target) * 100))
      const remaining = badge.unlocked ? 0 : Math.max(0, target - current)
      return { current, target, unit, percent, remaining }
    }
    const activityByDate = new Map((profileCalendar?.activity || []).map((item) => [
      String(item.date || '').slice(0, 10),
      Math.max(1, Number(item.sessionCount) || 0),
    ]))
    // Also accept the server's canonical date list. This makes a completed
    // day visible even if a response is missing per-day count metadata.
    for (const date of profileCalendar?.activityDates || []) {
      const key = String(date || '').slice(0, 10)
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && !activityByDate.has(key)) activityByDate.set(key, 1)
    }
    const today = new Date()
    const calendarDays = Array.from({ length: 365 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (364 - index))
      const key = getDateKey(date)
      const sessionCount = activityByDate.get(key) || 0
      return { key, sessionCount, level: sessionCount ? Math.min(4, sessionCount) : 0, date }
    })
    const calendarOffset = (calendarDays[0].date.getDay() + 6) % 7
    const calendarCells = [...Array(calendarOffset).fill(null), ...calendarDays]
    const mobileCalendarStart = new Date(today.getFullYear(), today.getMonth() - 6, today.getDate())
    const mobileCalendarDays = calendarDays.filter((day) => day.date >= mobileCalendarStart)
    const mobileCalendarOffset = (mobileCalendarDays[0]?.date.getDay() + 6) % 7
    const mobileCalendarCells = [...Array(mobileCalendarOffset).fill(null), ...mobileCalendarDays]
    const visibleMobileCalendarCells = showFullMobileCalendar ? calendarCells : mobileCalendarCells
    const sessionsThisYear = calendarDays.reduce(
      (total, day) => total + (day.date.getFullYear() === today.getFullYear() ? day.sessionCount : 0),
      0,
    )
    const getMonthLabels = (days, offset) => {
      const seenMonths = new Set()
      return days.reduce((labels, day, index) => {
        const monthKey = `${day.date.getFullYear()}-${day.date.getMonth()}`
        if (!seenMonths.has(monthKey)) {
          seenMonths.add(monthKey)
          labels.push({
            label: day.date.toLocaleDateString(undefined, { month: 'short' }),
            column: Math.floor((offset + index) / 7) + 1,
          })
        }
        return labels
      }, [])
    }
    const desktopMonthLabels = getMonthLabels(calendarDays, calendarOffset)
    const mobileMonthLabels = getMonthLabels(
      showFullMobileCalendar ? calendarDays : mobileCalendarDays,
      showFullMobileCalendar ? calendarOffset : mobileCalendarOffset,
    )
    const memberSince = profile.createdAt
      ? new Date(profile.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : 'DailyStreak member'
    const totalStudySeconds = Number(stats?.totalSeconds || 0)
    const totalHours = Math.floor(totalStudySeconds / 3600)
    const remainingMinutes = Math.floor((totalStudySeconds % 3600) / 60)
    return <>
      <section className="profile-overview">
        <div className="profile-overview-identity">
          <div className="profile-avatar-wrap">
            {profile.avatarUrl
              ? <img className="profile-avatar-image" src={profile.avatarUrl} alt={profile.name + ' profile'} />
              : <Avatar initials={profile.avatar} src={profile.avatarUrl} alt="Your profile photo" size="large" />}
            <span className="profile-level">LVL {profile.level}</span>
          </div>
          <div className="profile-main">
            <span className="eyebrow">YOUR DAILY JOURNEY</span>
            <h1 className="font-display">{profile.name}</h1>
            <p>{profile.username} <span>·</span> {memberSince}</p>
            {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          </div>
        </div>
        <div className="profile-control-row">
          <div className="profile-header-actions">
            <button className="button-outline profile-control-button" onClick={() => { setProfileAvatarData(''); setFormError(''); setDialog('edit-profile') }}><Settings2 size={15} /> Edit profile</button>
            <button className="button-outline profile-control-button" onClick={() => setView('settings')}><Settings2 size={15} /> Account settings</button>
          </div>
          <span className={`profile-visibility-pill ${profile.visibility === 'public' ? 'is-public' : ''}`}>
            {profile.visibility === 'public' ? <Users size={13} /> : <LockKeyhole size={13} />}
            {profile.visibility === 'public' ? 'Public profile' : 'Private profile'}
          </span>
        </div>
      </section>
      <ProfileSocialStrip followers={profileSocial.followers} following={following}
        followerCount={profileSocial.followerCount} followingCount={profileSocial.followingCount} />

      {profileLoading && !profileProgress && <div className="profile-loading"><span className="progress-spinner" /> Loading your progress…</div>}
      {profileError && <div className="profile-error" role="alert">{profileError}<button className="text-button" onClick={() => refreshProfileProgress().catch(() => {})}>Try again <ArrowRight size={14} /></button></div>}

      <section className="profile-section profile-activity-section">
        <div className="profile-section-heading">
          <div><h2 className="font-display">Your activity</h2></div>
          <span className="profile-section-note"><strong>{sessionsThisYear.toLocaleString()} sessions this year</strong></span>
        </div>
        {calendarError
          ? <div className="profile-error" role="alert">{calendarError}<button className="text-button" onClick={() => refreshProfileCalendar().catch(() => {})}>Try again <ArrowRight size={14} /></button></div>
          : calendarLoading && !profileCalendar
            ? <div className="profile-loading"><span className="progress-spinner" /> Loading your activity…</div>
            : <div className={`profile-calendar-wrap ${showFullMobileCalendar ? 'profile-calendar-mobile-full-year' : ''}`}>
              <div className="profile-calendar-month-labels profile-calendar-month-labels-desktop" aria-hidden="true">
                {desktopMonthLabels.map((month, index) => <span key={`desktop-month-${index}`} style={{ gridColumnStart: month.column }}>{month.label}</span>)}
              </div>
              <div className="profile-calendar-month-labels profile-calendar-month-labels-mobile" aria-hidden="true">
                {mobileMonthLabels.map((month, index) => <span key={`mobile-month-${index}`} style={{ gridColumnStart: month.column }}>{month.label}</span>)}
              </div>
              <div className="profile-calendar-grid profile-calendar-grid-desktop" aria-label="Completed focus session activity for the last 12 months">
                {calendarCells.map((day, index) => day
                  ? <span
                      key={day.key}
                      className={day.level ? `activity-level-${day.level}` : ''}
                      style={day.level ? { backgroundColor: (theme === 'light'
                        ? ['#eee6dc', '#fbd0ae', '#f6a46a', '#df6c2d', '#a84318']
                        : ['#302a25', '#57301d', '#91431f', '#d65a20', '#ff8a42'])[day.level] } : undefined}
                      title={day.key + (day.sessionCount ? ` · ${day.sessionCount} completed focus sessions` : ' · no activity')}
                      aria-label={day.key + (day.sessionCount ? ` ${day.sessionCount} completed focus sessions` : ' no activity')}
                    />
                  : <span key={`calendar-spacer-${index}`} className="activity-calendar-spacer" aria-hidden="true" />)}
              </div>
              <div className="profile-calendar-grid profile-calendar-grid-mobile" aria-label={`Completed focus session activity for the last ${showFullMobileCalendar ? '12' : '6'} months`}>
                {visibleMobileCalendarCells.map((day, index) => day
                  ? <span
                      key={day.key}
                      className={day.level ? `activity-level-${day.level}` : ''}
                      style={day.level ? { backgroundColor: (theme === 'light'
                        ? ['#e9ede5', '#9be9a8', '#40c463', '#30a14e', '#216e39']
                        : ['#26352b', '#0e4429', '#006d32', '#26a641', '#39d353'])[day.level] } : undefined}
                      title={day.key + (day.sessionCount ? ` · ${day.sessionCount} completed focus sessions` : ' · no activity')}
                      aria-label={day.key + (day.sessionCount ? ` ${day.sessionCount} completed focus sessions` : ' · no activity')}
                    />
                  : <span key={`mobile-calendar-spacer-${index}`} className="activity-calendar-spacer" aria-hidden="true" />)}
              </div>
              <div className="profile-calendar-mobile-action">
                <button type="button" className="text-button" onClick={() => setShowFullMobileCalendar((current) => !current)}>
                  {showFullMobileCalendar ? 'Show 6 months' : 'View full year'}
                  {showFullMobileCalendar ? <ChevronDown size={14} /> : <ArrowRight size={14} />}
                </button>
              </div>
            </div>}
      </section>

      <section className="profile-section">
        <div className="profile-section-heading"><div><h2 className="font-display">Your progress</h2></div></div>
        <div className="profile-summary-grid">
          <article className="profile-summary-card">
            <span className="profile-summary-icon"><Clock3 size={19} /></span>
            <span className="profile-summary-label">TOTAL STUDY TIME</span>
            <strong>{totalHours.toLocaleString()}<small>h</small> {remainingMinutes}<small>m</small></strong>
            <span className="profile-summary-caption">Across all completed focus sessions</span>
          </article>
          <article className="profile-summary-card">
            <span className="profile-summary-icon"><CheckCircle2 size={19} /></span>
            <span className="profile-summary-label">COMPLETED TASKS</span>
            <strong>{Number(stats?.completedTasks || 0).toLocaleString()}</strong>
            <span className="profile-summary-caption">Challenge check-ins completed</span>
          </article>
        </div>
      </section>

      <section className="profile-section profile-achievements-section">
        <div className="profile-section-heading">
          <div><h2 className="font-display">Achievements</h2></div>
          <span className="profile-section-note">{achievements.filter((badge) => badge.unlocked).length} of {achievements.length} earned</span>
        </div>
        <div className="achievement-grid">{achievements.map((badge) => {
          const progress = achievementProgress(badge)
          return <div key={badge.key || badge.title} className={`achievement-card ${badge.unlocked ? '' : 'achievement-locked'}`}>
            <span className={`achievement-icon achievement-${badge.tone}`}>{badge.unlocked ? badge.icon : <LockKeyhole size={16} />}</span>
            <div className="achievement-copy">
              <strong>{badge.title}</strong>
              <span title={badge.note}>{badge.unlocked ? 'Achievement earned' : badge.note}</span>
              {!badge.unlocked && progress.unit && <div className="achievement-progress" role="progressbar" aria-label={`${badge.title} progress`} aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
                <span style={{ width: `${progress.percent}%` }} />
              </div>}
            </div>
            {badge.unlocked
              ? <i className="achievement-status"><Check size={11} /> Earned</i>
              : <span className="achievement-status achievement-status-locked" aria-label={`${progress.remaining} ${progress.unit} remaining`}>
                  {progress.unit ? `${progress.remaining} ${progress.unit} left` : <LockKeyhole size={14} />}
                </span>}
          </div>
        })}</div>
      </section>
    </>
  }
  function renderSettings() {
    return <section className="account-settings-page">
      <div className="page-intro-row account-settings-heading">
        <div><span className="eyebrow">YOUR ACCOUNT</span><h1 className="font-display">Account settings</h1><p>Manage your profile, privacy, and sign-in preferences.</p></div>
        <button type="button" className="button-outline" onClick={() => setView('profile')}><ArrowRight size={15} /> Back to profile</button>
      </div>
      <section className="account-settings-section">
        <div className="account-settings-copy"><span className="eyebrow">PROFILE</span><h2 className="font-display">{profile.name || 'Your profile'}</h2><p>{profile.username || 'Add a username'} · {profile.visibility === 'public' ? 'Public profile' : 'Private profile'}</p></div>
        <button type="button" className="button-outline" onClick={() => { setProfileAvatarData(''); setFormError(''); setDialog('edit-profile') }}><Settings2 size={16} /> Edit profile</button>
      </section>
      <section className="account-settings-section">
        <div className="account-settings-copy"><span className="eyebrow">SIGN-IN</span><h2 className="font-display">Email and password</h2><p>{profile.email || 'Email connected to your account'} · managed by your sign-in provider</p></div>
        <button type="button" className="button-outline" onClick={() => { setPasswordError(''); setDialog('change-password') }}>Change password</button>
      </section>
      <section className="account-settings-section">
        <div className="account-settings-copy"><span className="eyebrow">APPEARANCE</span><h2 className="font-display">Color theme</h2><p>Choose a theme that feels comfortable for your study sessions.</p></div>
        <button type="button" className="button-outline" onClick={toggleTheme}>{theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}{theme === 'dark' ? 'Switch to light' : 'Switch to dark'}</button>
      </section>
      <section className="account-settings-section account-settings-signout">
        <div className="account-settings-copy"><span className="eyebrow">SESSION</span><h2 className="font-display">Sign out</h2><p>Your account and progress will remain saved.</p></div>
        <button type="button" className="button-outline" onClick={handleSignOut}><LogIn size={16} /> Sign out</button>
      </section>
    </section>
  }
  if (backendStatus === 'checking' || backendStatus === 'unavailable') {
    return <main className="public-home" aria-busy={backendStatus === 'checking'}>
      <section className="public-login-wrap">
        <div className="auth-gate-card public-login-card">
          <div className="auth-gate-brand"><span className="brand-mark"><span /></span><span className="font-display">daily<span>streak</span></span></div>
          {backendStatus === 'checking' ? <div className="session-restore" role="status" aria-live="polite">
            <style>{`
              .session-restore { display:flex; flex-direction:column; align-items:center; gap:8px; padding:24px 0; text-align:center; }
              .session-restore .session-ember { width:112px; height:112px; animation: session-ember-bob 1.5s ease-in-out infinite; }
              .session-restore p { margin:0; }
              @keyframes session-ember-bob { 0%,100% { transform:translateY(0) rotate(-3deg); } 50% { transform:translateY(-7px) rotate(3deg); } }
              @media (prefers-reduced-motion: reduce) { .session-restore .session-ember { animation:none; } }
            `}</style>
            <Ember mood="celebrating" className="session-ember" />
            <strong>Ember is getting things ready!</strong>
            <p>Restoring your session…</p>
          </div> : <>
            <h1 className="font-display">Couldn’t connect</h1>
            <p role="alert">We couldn’t restore your session. Check your connection and try again.</p>
            <button className="button-lime button-full" onClick={() => window.location.reload()}>Try again</button>
          </>}
        </div>
      </section>
    </main>
  }
  if (!signedIn) {
    return <main className="public-home">
      <header className="public-nav"><a className="public-brand" href="/"><span className="brand-mark"><span /></span><span className="font-display">daily<span>streak</span></span></a><div className="public-nav-actions"><button className="theme-toggle" onClick={toggleTheme} aria-label="Toggle theme">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button><button className="public-login-link" onClick={() => setAuthScreen('login')}>Log in <ArrowRight size={15} /></button></div></header>
      {authScreen === 'welcome' ? <>
        <section className="public-hero">
          <div className="public-hero-copy">
            <h1 className="font-display">Build habits<br />that <em>stick.</em></h1>
            <p>Set challenges, track your focus sessions, and build your streak. Stay consistent, one day at a time.</p>
            <div className="public-hero-actions">
              <button className="button-lime public-primary" onClick={() => setAuthScreen('login')}>Get started <ArrowRight size={17} /></button>
              <a className="public-secondary" href="#how-it-works">How it works <ArrowDownRight size={16} /></a>
            </div>
          </div>
          <div className="public-hero-art">
            <div className="public-ember"><Ember mood="celebrating" /></div>
            <div className="public-progress-card" aria-label="Example weekly activity">
              <div className="public-progress-top"><span>Weekly activity</span></div>
              <div className="public-progress-number">05<span> / 07 days</span></div>
              <p>5 days completed</p>
              <div className="public-week-grid" aria-label="Five of seven days completed">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => <span key={i} className={i < 5 ? 'day-complete' : 'day-pending'}>{day}</span>)}
              </div>
              <div className="public-progress-foot"><Flame size={15} /> 5-day streak</div>
            </div>
          </div>
        </section>
        <section className="public-how" id="how-it-works"><div className="public-section-heading"><span className="eyebrow">A SIMPLE WAY FORWARD</span><h2 className="font-display">Build a rhythm that lasts.</h2><p>No dramatic overnight changes. Just a little progress you can return to, one day at a time.</p></div><div className="public-feature-grid"><article><Target size={21} /><small>01 / CHOOSE</small><h3 className="font-display">Pick your challenge</h3><p>Choose a habit that matters to you, or create a personal challenge around the goal you care about.</p></article><article><Clock3 size={21} /><small>02 / SHOW UP</small><h3 className="font-display">Make time for it</h3><p>Start focused sessions, give one task your attention, and make time for the work that matters.</p></article><article><Users size={21} /><small>03 / GROW</small><h3 className="font-display">Keep going together</h3><p>Share your progress, connect with other people, and celebrate the effort behind every win.</p></article></div></section>
        <section className="public-toolkit"><div className="public-section-heading"><span className="eyebrow">YOUR PERSONAL PROGRESS SPACE</span><h2 className="font-display">Everything you need to keep showing up.</h2><p>A little structure for your goals. A clear view of the work you put in.</p></div><div className="public-toolkit-grid"><article><span className="public-toolkit-icon"><Flame size={19}/></span><h3 className="font-display">Build your streak</h3><p>See your consistency take shape with daily check-ins and a simple weekly rhythm.</p></article><article><span className="public-toolkit-icon"><Zap size={19}/></span><h3 className="font-display">Focus with intention</h3><p>Give your challenge dedicated time with focus sessions you can repeat.</p></article><article><span className="public-toolkit-icon"><BarChart3 size={19}/></span><h3 className="font-display">See your progress</h3><p>Track challenge progress, earn experience, and recognize the effort you put in.</p></article><article><span className="public-toolkit-icon"><Trophy size={19}/></span><h3 className="font-display">Celebrate milestones</h3><p>Use achievements and friendly rankings to make steady progress feel rewarding.</p></article></div></section>
        <section className="public-manifesto"><div><span className="public-kicker">NO PERFECT ROUTINES REQUIRED</span><h2 className="font-display">You don't need a perfect day.<br/><em>You just need to begin.</em></h2><p>Start with one challenge. Give it a little time. Come back tomorrow.</p></div><button className="button-lime public-primary" onClick={() => setAuthScreen('login')}>Enter DailyStreak <ArrowRight size={17}/></button></section>
        <footer className="public-footer"><span>daily<span>streak</span></span><span>Small steps. Real momentum.</span><button onClick={() => setAuthScreen('login')}>Log in <ArrowRight size={14} /></button></footer>
      </> : <section className="public-login-wrap"><button className="public-back-link" onClick={() => { setAuthScreen('welcome'); setAuthError('') }}>← Back to home</button><div className="auth-gate-card public-login-card"><div className="auth-gate-brand"><span className="brand-mark"><span /></span><span className="font-display">daily<span>streak</span></span></div><span className="eyebrow">WELCOME TO DAILYSTREAK</span><h1 className="font-display">Build habits that stick.</h1><p>Stay focused, build discipline, and achieve your goals one day at a time.</p>{backendStatus === 'checking' && <p className="mock-note">Connecting to your account…</p>}{backendStatus === 'unavailable' && <p className="form-error" role="alert">Account service is unavailable. {backendError || 'Check your connection and try again.'}</p>}{authError && <p className="form-error" role="alert">{authError}</p>}<a className="button-lime button-full" href="/api/auth/google"><span aria-hidden="true">G</span> Continue with Google <ArrowRight size={16} /></a></div></section>}
    </main>
  }

  return (
    <>
      <div className="app-shell">
      <aside className="sidebar">
        <button className="brand-lockup" onClick={() => setView('dashboard')} aria-label="DailyStreak home"><span className="brand-mark"><span /></span><span className="font-display">daily<span>streak</span></span></button>
        <div className="sidebar-section-label">YOUR SPACE</div>
        <nav className="side-nav" aria-label="Main navigation">{navigation.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${view === id ? 'nav-active' : ''}`} onClick={() => setView(id)}><Icon size={18} strokeWidth={view === id ? 2.4 : 1.9} /><span>{label}</span>{id === 'community' && <i className="nav-indicator" />}</button>)}</nav>
        <div className="sidebar-bottom">
          <button className={`sidebar-profile ${view === 'profile' ? 'is-active' : ''}`} onClick={() => setView('profile')}><Avatar initials={profile.avatar} src={profile.avatarUrl} alt="Your profile photo" /><span><strong>{profile.name}</strong><small>Your profile</small></span><ChevronRight size={16} /></button>
        </div>
      </aside>
      <main className="main-shell">
        <header className="topbar"><div className="breadcrumbs"><strong>{pageTitle}</strong></div><div className="topbar-right">{['running', 'paused'].includes(activeSession?.status) && <button className="session-return-button" type="button" onClick={() => setTimerOpen(true)}><Clock3 size={15} /> {activeSession.status === 'paused' ? 'Paused' : formatCountdown(sessionRemainingMs)} <span>Return to timer</span></button>}<div className="notification-wrap">
            <button className={`notification-trigger${notificationsOpen ? ' is-open' : ''}`} type="button" onClick={openNotifications} aria-label="Notifications" aria-expanded={notificationsOpen} aria-haspopup="dialog">
              <Bell size={18}/>
              {(incomingFollowRequests.filter(r => !r.readAt).length + activityNotifications.filter(r => !r.readAt).length) > 0 && <span className="notification-count">{(incomingFollowRequests.filter(r => !r.readAt).length + activityNotifications.filter(r => !r.readAt).length) > 9 ? '9+' : incomingFollowRequests.filter(r => !r.readAt).length + activityNotifications.filter(r => !r.readAt).length}</span>}
            </button>
            <AnimatePresence>
              {notificationsOpen && <motion.div className="notification-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-hidden="true" onClick={() => setNotificationsOpen(false)} />}
            </AnimatePresence>
            <AnimatePresence>
              {notificationsOpen && <motion.section className="notification-panel" role="dialog" aria-modal="true" aria-label="Notifications"
                initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={reducedMotion ? { duration: 0 } : { duration: 0.18 }}>
                <div className="notification-panel-head">
                  <div><span className="eyebrow">YOUR ACTIVITY</span><h2 className="font-display">Notifications</h2><p>{incomingFollowRequests.length ? `${incomingFollowRequests.length} follow request${incomingFollowRequests.length === 1 ? '' : 's'}` : 'You’re all caught up'}</p></div>
                  <button className="notification-close" type="button" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"><X size={19}/></button>
                </div>
                <div className="notification-filter-row" role="tablist" aria-label="Notification filters">
                  {[['all','All'],['social','Social'],['achievements','Achievements']].map(([key,label]) => <button key={key} type="button" role="tab" aria-selected={notificationFilter === key} className={notificationFilter === key ? 'is-active' : ''} onClick={() => setNotificationFilter(key)}>{label}{key === 'social' && incomingFollowRequests.length > 0 && <span>{incomingFollowRequests.length}</span>}</button>)}
                </div>
                <div className="notification-feed">
                  {notificationFilter !== 'achievements' && incomingFollowRequests.length > 0 && <>
                    <h3 className="notification-day-label">SOCIAL ACTIVITY</h3>
                    {incomingFollowRequests.map((request) => <article className={`notification-item${request.readAt ? '' : ' is-unread'}`} key={request.id}>
                      <div className="notification-avatar"><Avatar initials={(request.name || '?').split(/\s+/).map((part) => part[0]).join('').slice(0,2).toUpperCase()} src={request.avatarUrl} alt={`${request.name} profile photo`} size="small"/></div>
                      <div className="notification-item-copy"><strong>New follow request</strong><span><b>{request.name}</b> wants to follow you.</span><small>{request.createdAt ? new Date(request.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Recently'}</small>
                        <div className="notification-item-actions"><button type="button" onClick={() => respondToFollowRequest(request.id, 'accept')}><Check size={14}/> Accept</button><button type="button" onClick={() => respondToFollowRequest(request.id, 'decline')}><X size={14}/> Decline</button></div>
                      </div>
                      {!request.readAt && <button className="notification-unread-dot" type="button" aria-label="Mark notification as read" onClick={() => markFollowRequestRead(request.id)}/>}
                    </article>)}
                  </>}
                  {notificationError && <p role="alert">{notificationError} <button type="button" onClick={refreshNotifications}>Retry</button></p>}
                  {activityNotifications.filter(n => notificationFilter === 'all' || (notificationFilter === 'social' && n.kind === 'group') || (notificationFilter === 'achievements' && n.kind === 'achievement')).map(n => <article key={n.id} className={`notification-item${n.readAt ? '' : ' is-unread'}`}>
                    <div className="notification-item-copy"><strong>{n.kind === 'group' ? 'Group activity' : 'Achievement'}</strong><span>{n.message}</span><small>{new Date(n.createdAt).toLocaleString()}</small></div>
                    {!n.readAt && <button className="notification-unread-dot" type="button" aria-label="Mark notification as read" onClick={() => markActivityRead([n.id])}/>}
                  </article>)}
                  {notificationFilter === 'achievements' && !activityNotifications.some(n => n.kind === 'achievement') && <div className="notification-empty-state"><span className="notification-empty-icon"><Trophy size={24}/></span><strong>Milestones belong here</strong><p>Achievement activity will appear here when the app records a newly unlocked milestone.</p></div>}
                  {notificationFilter !== 'achievements' && incomingFollowRequests.length === 0 && !activityNotifications.some(n => (notificationFilter === 'all' || n.kind === 'group')) && <div className="notification-empty-state"><span className="notification-empty-icon"><Bell size={23}/></span><strong>You’re all caught up</strong><p>When someone follows you or sends a request, you’ll see it here.</p></div>}
                </div>
                <div className="notification-panel-foot"><span>{notificationsLoading ? 'Updating activity…' : 'Your DailyStreak activity'}</span>{(incomingFollowRequests.some((request) => !request.readAt) || activityNotifications.some(n => !n.readAt)) && <button type="button" onClick={async () => { await markActivityRead([], true); const ids = incomingFollowRequests.filter((request) => !request.readAt).map((request) => request.id); try { await apiRequest('/api/follows', { method: 'POST', body: { action: 'mark-read', requestIds: ids } }); setIncomingFollowRequests((current) => current.map((request) => ids.includes(request.id) ? { ...request, readAt: new Date().toISOString() } : request)) } catch (error) { notify(error.message) } }}>Mark all as read</button>}</div>
              </motion.section>}
            </AnimatePresence>
          </div><details className="nav-more"><summary aria-label="More options" title="More options"><MoreHorizontal size={21}/></summary><div className="nav-more-panel"><button onClick={e => { toggleTheme(); e.currentTarget.closest('details').open = false }}>{theme === 'dark' ? <Sun size={18}/> : <Moon size={18}/>} {theme === 'dark' ? 'Light mode' : 'Dark mode'}</button><button onClick={e => { setView('settings'); e.currentTarget.closest('details').open = false }}><Settings2 size={18}/> Account settings</button><button className="nav-signout" onClick={e => { e.currentTarget.closest('details').open = false; handleSignOut() }}><LogIn size={18}/> Sign out</button></div></details></div></header>
        <div className="page-content"><AnimatePresence mode="wait"><motion.div key={view} className="page-view" initial={{ opacity: 0, y: reducedMotion ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reducedMotion ? 0 : -5 }} transition={reducedMotion ? { duration: 0 } : { duration: motionDuration.screen }}>{view === 'dashboard' ? renderDashboard() : view === 'challenges' ? renderChallenges() : view === 'community' ? renderCommunity() : view === 'leaderboard' ? renderLeaderboard() : view === 'groups' ? renderGroups() : view === 'study-room' && selectedStudyGroup ? <StudyRoom group={selectedStudyGroup} profile={profile} onBack={goBack} onLeave={() => leaveGroup(selectedStudyGroup)} notify={notify} /> : view === 'profile' ? renderProfile() : view === 'settings' ? renderSettings() : view === 'public-profile' ? <PublicProfile handle={publicProfileHandle} onBack={goBack} onAccount={() => setView('profile')} /> : <NotFound onHome={() => setView('dashboard')} />}</motion.div></AnimatePresence></div>
      </main>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.map(({ id, label, icon: Icon }) => <button type="button" key={id} aria-current={view === id || (id === 'groups' && view === 'study-room') ? 'page' : undefined} className={view === id || (id === 'groups' && view === 'study-room') ? 'mobile-active' : ''} onClick={() => setView(id)}><Icon size={21}/><span>{label}</span></button>)}
        <button type="button" className={view === 'profile' ? 'mobile-active' : ''} aria-current={view === 'profile' ? 'page' : undefined} onClick={() => setView('profile')}><Avatar initials={profile.avatar} src={profile.avatarUrl} size="small" /><span>Profile</span></button>
      </nav>
      <Toast toast={toast} onDismiss={() => setToast('')} />

      <Dialog open={dialog === 'session-duration'} onClose={() => { setPendingSessionChallenge(null); setCustomSessionLength(false); closeDialog() }} title="Choose your focus time">
        <div className="form-dialog focus-duration-dialog">
          <p className="dialog-description">How long would you like to focus on {pendingSessionChallenge?.title || 'this challenge'}?</p>
          <fieldset className="session-duration-options">
            <legend className="field-label">Quick picks</legend>
            <div className="session-duration-grid" role="group" aria-label="Focus session length">
              {[15, 25, 45, 60].map((minutes) => <button key={minutes} type="button" className={`session-duration-choice${!customSessionLength && selectedSessionMinutes === minutes ? ' is-selected' : ''}`} aria-pressed={!customSessionLength && selectedSessionMinutes === minutes} onClick={() => { setSelectedSessionMinutes(minutes); setCustomSessionLength(false) }}>
                <strong>{minutes}</strong><span>min</span>{minutes === 25 && <small>Pomodoro</small>}
              </button>)}
              <button type="button" className={`session-duration-choice session-duration-custom${customSessionLength ? ' is-selected' : ''}`} aria-pressed={customSessionLength} onClick={() => { setCustomSessionLength(true); if ([15, 25, 45, 60].includes(selectedSessionMinutes)) setSelectedSessionMinutes(30) }}>
                <strong>Custom</strong><span>5–240 min</span>
              </button>
            </div>
          </fieldset>
          {customSessionLength && <label className="field-label session-custom-length">Custom length in minutes<input type="number" min="5" max="240" step="5" value={selectedSessionMinutes} onChange={(event) => setSelectedSessionMinutes(Math.min(240, Math.max(5, Number(event.target.value) || 5)))} /></label>}
          <button className="button-lime button-full" onClick={beginSession} disabled={!pendingSessionChallenge || startingSessionRef.current}><Clock3 size={17} /> Start {selectedSessionMinutes}-minute session</button>
        </div>
      </Dialog>

      <Dialog open={dialog === 'change-password'} onClose={() => { if (!passwordSubmitting) { setPasswordError(''); closeDialog() } }} title="Change password">
        <form className="form-dialog" onSubmit={handlePasswordChange}>
          <p className="dialog-description">Choose a new password for your DailyStreak account.</p>
          <label className="field-label">New password<input name="password" type="password" autoComplete="new-password" minLength="8" maxLength="128" required /></label>
          <label className="field-label">Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" minLength="8" maxLength="128" required /></label>
          {passwordError && <p className="form-error" role="alert">{passwordError}</p>}
          <button className="button-lime button-full" type="submit" disabled={passwordSubmitting}>{passwordSubmitting ? 'Saving password…' : 'Update password'}</button>
        </form>
      </Dialog>

      <Dialog open={['running', 'paused'].includes(activeSession?.status) && timerOpen} keepMounted onClose={() => setTimerOpen(false)} title="You're in focus mode" fullscreen className="focus-session-dialog">{activeSession && <FocusTimer session={activeSession} remainingMs={sessionRemainingMs} onGiveUp={requestEndSession} onPauseResume={pauseResumeSession} busy={sessionActionBusy} />}</Dialog>

      <Dialog open={Boolean(pendingSessionToEnd)} onClose={() => setPendingSessionToEnd(null)} title="End this focus session?">
        <div className="form-dialog">
          <p className="dialog-description">Ending early will discard this session. No XP or challenge progress will be added.</p>
          <div className="confirmation-actions">
            <button type="button" className="button-outline" onClick={() => setPendingSessionToEnd(null)}>Keep focusing</button>
            <button type="button" className="button-danger" onClick={() => confirmEndSession(pendingSessionToEnd)}>End session</button>
          </div>
        </div>
      </Dialog>

      <Dialog open={dialog === 'challenge'} onClose={closeDialog} title={openedChallenge?.title || 'Challenge details'}>
        {openedChallenge && <div className="challenge-dialog-body"><div className={`challenge-detail-art detail-${openedChallenge.color}`}><span>{openedChallenge.icon}</span><div className="challenge-detail-stars">✦ · ✧</div></div><span className="category-chip">{openedChallenge.category}</span><p className="detail-description">{openedChallenge.detail} Build a routine that feels good, one day at a time.</p><div className="detail-stats"><div><Clock3 size={16} /><strong>{openedChallenge.duration}</strong><span>duration</span></div><div><Sparkles size={16} /><strong>{openedChallenge.reward} XP</strong><span>reward</span></div><div><Target size={16} /><strong>{openedChallenge.progress} days</strong><span>your progress</span></div></div><div className="detail-progress"><div className="progress-track"><span style={{ width: `${Math.min(100, openedChallenge.progress / Number(openedChallenge.duration.split(' ')[0]) * 100)}%` }} /></div><span>{Math.min(100, Math.round(openedChallenge.progress / Number(openedChallenge.duration.split(' ')[0]) * 100))}% complete</span></div>{challengeProgressLoading && <div className="challenge-progress-loading"><span className="progress-spinner" /> Loading your saved progress…</div>}{challengeProgressError && <p className="form-error" role="alert">{challengeProgressError}</p>}{challengeProgress && <section className="challenge-history" aria-label="Your challenge progress"><div className="challenge-history-heading"><div><span className="eyebrow">YOUR REAL ACTIVITY</span><h3 className="font-display">Progress overview</h3></div><span className="challenge-history-count">{challengeProgress.stats.sessionCount} sessions</span></div><div className="challenge-metric-grid"><div className="challenge-metric"><Clock3 size={17}/><strong>{formatStudyTime(challengeProgress.stats.totalSeconds)}</strong><span>Time studied</span></div><div className="challenge-metric"><Sparkles size={17}/><strong>{challengeProgress.stats.totalXp.toLocaleString()} XP</strong><span>XP earned</span></div><div className="challenge-metric"><CalendarDays size={17}/><strong>{challengeProgress.stats.activeDays}</strong><span>Days completed</span></div><div className="challenge-metric"><Flame size={17}/><strong>{getChallengeStreaks(challengeProgress.checkinDates).current} days</strong><span>Challenge streak</span></div><div className="challenge-metric"><Award size={17}/><strong>{getChallengeStreaks(challengeProgress.checkinDates).longest} days</strong><span>Best challenge streak</span></div><div className="challenge-metric"><Target size={17}/><strong>{challengeProgress.stats.sessionCount ? (challengeProgress.stats.totalSeconds / challengeProgress.stats.sessionCount / 60).toFixed(0) + 'm' : '—'}</strong><span>Avg. session</span></div></div><div className="challenge-activity-block"><div className="challenge-history-subhead"><strong>Completed days</strong><span>{challengeProgress.stats.activeDays} recorded</span></div><div className="challenge-activity-calendar">{Array.from({ length: 28 }, (_, index) => { const date = new Date(); date.setHours(0,0,0,0); date.setDate(date.getDate() - (27 - index)); const key = getDateKey(date); const done = challengeProgress.checkinDates.includes(key); return <span key={key} className={done ? 'is-complete' : ''} title={key} aria-label={key + ': ' + (done ? 'completed' : 'no check-in')}>{done ? <Check size={11}/> : ''}</span> })}</div></div><div className="challenge-session-history"><div className="challenge-history-subhead"><strong>Recent focus sessions</strong><span>Latest {Math.min(10, challengeProgress.sessions.length)}</span></div>{challengeProgress.sessions.length ? challengeProgress.sessions.slice(0,10).map((session) => <div className="challenge-session-row" key={session.id}><span className="challenge-session-icon"><Clock3 size={15}/></span><span className="challenge-session-date"><strong>{new Date(session.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</strong><small>{new Date(session.startedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</small></span><strong className="challenge-session-duration">{formatStudyTime((new Date(session.endsAt).getTime() - new Date(session.startedAt).getTime()) / 1000)}</strong><span className="challenge-session-xp">+{session.xpAwarded} XP</span></div>) : <p className="challenge-history-empty">No completed focus sessions yet. Your finished sessions will appear here.</p>}</div></section>}{proofNotes.filter((item) => item.challengeId === openedChallenge.id && item.note).slice(-1).map((item) => <p className="saved-proof" key={item.id}><strong>Your note</strong> “{item.note}”</p>)}{activeSession?.challengeId === openedChallenge.id && <SessionCountdown session={activeSession} remainingMs={sessionRemainingMs} onGiveUp={giveUpSession} />}{openedChallenge.completed ? <div className="completed-banner"><Award size={18} /> Challenge complete — you did it!</div> : <button className="button-lime button-full" onClick={() => startSession(openedChallenge)} disabled={Boolean(activeSession) || openedChallenge.checkedInOn === todayKey}><Clock3 size={17} /> {activeSession?.challengeId === openedChallenge.id ? 'Session in progress' : openedChallenge.checkedInOn === todayKey ? 'Done for today' : 'Choose focus time'}</button>}{!openedChallenge.joined && <button className="button-outline button-full" onClick={() => joinChallenge(openedChallenge)}><Plus size={17} /> Join challenge</button>}<p className="mock-note">Choose a focus duration that works for you. Your session is saved to your account.</p></div>}
      </Dialog>

      <Dialog open={activeSession?.status === 'completed'} onClose={continueSession} title="Session complete!" fullscreen>
        <div className="session-celebration">
          <SessionFireworks />
          <div className="session-celebration-mark ember-celebration-mark"><Ember mood="celebrating" /></div>
          <p className="dialog-lead">You showed up. That counts.</p>
          <p className="session-completed-duration">{formatStudyTime(Math.max(0, Number(activeSession?.focusedSeconds) || Math.round((activeSession?.endsAt - activeSession?.startedAt) / 1000)))} of focused work</p>
          <div className="checkin-reward">
            <span><Flame size={17} /> {activeSession?.streakAfter > activeSession?.streakBefore ? `Streak increased: ${activeSession?.streakBefore} → ${activeSession?.streakAfter} days` : `Streak held at ${activeSession?.streakAfter} days`}</span>
            <span><Sparkles size={16} /> +{activeSession?.xpEarned || 0} XP</span>
          </div>
          <p className="dialog-description">Your session, rewards and challenge progress are saved.</p>
          <div className="session-share-panel">
            <div className="session-share-heading"><strong>Share your moment</strong><span>Optional</span></div>
            <p className="dialog-description">Add a photo to create a highlight in the Community.</p>
            {activeSession?.photo
              ? <div className="session-photo-preview-wrap"><img className="proof-preview" src={activeSession.photo} alt="Preview of your session highlight" /><button type="button" className="button-outline session-photo-remove" onClick={() => { setActiveSession((current) => current?.status === 'completed' ? { ...current, photo: '' } : current); setSessionShareError('') }} disabled={sharingSessionId === activeSession?.id}>Remove photo</button></div>
              : <label className="proof-upload"><ImagePlus size={19} /><span>Add a photo <small>JPEG, PNG or WebP · up to 2 MB</small></span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={selectSessionPhoto} /></label>}
            {sessionShareError && <p className="session-share-error" role="alert">{sessionShareError}</p>}
            <button className="button-lime button-full session-share-button" type="button" onClick={shareSessionPhoto} disabled={!activeSession?.photo || sharingSessionId === activeSession?.id}>
              {sharingSessionId === activeSession?.id ? <><span className="progress-spinner" /> Posting…</> : <><ImagePlus size={17} /> Share to Community</>}
            </button>
            {!activeSession?.photo && <p className="session-share-hint">Choose a photo to enable sharing. Your session is already saved.</p>}
          </div>
          <button className="button-outline button-full" type="button" onClick={continueSession} disabled={sharingSessionId === activeSession?.id}>Continue without sharing <ArrowRight size={16} /></button>
        </div>
      </Dialog>

      <Dialog open={dialog === 'create-challenge'} onClose={() => { if (!challengeSubmitting) { setEditingChallenge(null); closeDialog() } }} title={editingChallenge ? 'Edit your challenge' : 'Make a little promise'} size="wide">
        <form className="form-dialog" onSubmit={addChallenge}>
          <p className="dialog-description">{editingChallenge ? 'Update the details. Your completed days and session history will stay.' : 'A good challenge starts with something you care about.'}</p>
          <label className="field-label">Challenge name<input required maxLength="48" value={newChallenge.title} onChange={(event) => setNewChallenge((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Ten pages a day" /></label>
          <fieldset className="challenge-choice-field">
            <legend className="field-label">Choose a category</legend>
            <div className="category-choice-grid">{[{ name: 'Coding', icon: '⌘', note: 'Build a little every day' }, { name: 'Reading', icon: '▤', note: 'Make room for stories' }, { name: 'Fitness', icon: '↗', note: 'Move your body' }, { name: 'Meditation', icon: '☼', note: 'Find a quieter moment' }, { name: 'Wellness', icon: '✿', note: 'Care for yourself' }].map((item) => <button key={item.name} type="button" className={`category-choice ${newChallenge.category === item.name ? 'is-selected' : ''}`} aria-pressed={newChallenge.category === item.name} onClick={() => setNewChallenge((current) => ({ ...current, category: item.name }))}><span className="category-choice-icon">{item.icon}</span><span className="category-choice-copy"><strong>{item.name}</strong><small>{item.note}</small></span><span className="category-choice-check">{newChallenge.category === item.name ? '✓' : ''}</span></button>)}</div>
          </fieldset>
          <label className="field-label">What’s the daily habit?<textarea rows="2" maxLength="100" value={newChallenge.detail} onChange={(event) => setNewChallenge((current) => ({ ...current, detail: event.target.value }))} placeholder="Make it clear and kind to yourself." /></label>
          <fieldset className="challenge-choice-field duration-choice-field">
            <legend className="field-label">How long will you commit?</legend>
            {editingChallenge && Number.parseInt(editingChallenge.duration, 10) > 7 && Number.parseInt(editingChallenge.duration, 10) > Number(editingChallenge.progress || 0) && <p className="mock-note">Choose a duration of at least {editingChallenge.progress} completed days to keep your progress valid.</p>}
            <div className="duration-choice-grid">{[{ days: 7, amount: '1', unit: 'week', label: 'A week' }, { days: 30, amount: '1', unit: 'month', label: 'One month' }, { days: 90, amount: '3', unit: 'months', label: 'Three months' }, { days: 180, amount: '6', unit: 'months', label: 'Six months' }, { days: 365, amount: '1', unit: 'year', label: 'One year' }].filter(({ days }) => !editingChallenge || days >= Number(editingChallenge.progress || 0)).map(({ days, amount, unit, label }) => { const duration = `${days} days`; return <button key={days} type="button" className={`duration-choice ${newChallenge.duration === duration ? 'is-selected' : ''}`} aria-label={`${label}, ${days} days`} aria-pressed={newChallenge.duration === duration} onClick={() => setNewChallenge((current) => ({ ...current, duration }))}><strong>{amount}</strong><span>{unit}</span>{newChallenge.duration === duration && <small>Selected</small>}</button> })}</div>
          </fieldset>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <button className="button-dark button-full" type="submit" disabled={challengeSubmitting}><Sparkles size={17} /> {challengeSubmitting ? (editingChallenge ? 'Saving changes…' : 'Creating challenge…') : (editingChallenge ? 'Save challenge' : 'Create my challenge')}</button>
          {!editingChallenge && <p className="mock-note">Your challenge is saved to your account.</p>}
        </form>
      </Dialog>

      <Dialog open={Boolean(pendingDeleteChallenge)} onClose={() => { if (!challengeDeleting) setPendingDeleteChallenge(null) }} title="Delete this challenge?">
        <div className="form-dialog">
          <p className="dialog-description">You’re about to delete <strong>{pendingDeleteChallenge?.title || 'this challenge'}</strong>. Its progress, check-ins and challenge history will also be permanently deleted. This cannot be undone.</p>
          <div className="confirmation-actions">
            <button className="button-outline" type="button" onClick={() => setPendingDeleteChallenge(null)} disabled={challengeDeleting}>Cancel</button>
            <button className="button-danger" type="button" onClick={deleteChallenge} disabled={challengeDeleting}><Trash2 size={16} /> {challengeDeleting ? 'Deleting…' : 'Delete challenge'}</button>
          </div>
        </div>
      </Dialog>

      <Dialog open={dialog === 'create-group'} onClose={() => { if (!groupSubmitting) closeDialog() }} title="Create a group">
        <form className="form-dialog" onSubmit={addGroup}><p className="dialog-description">Bring people together around one shared habit.</p><label className="field-label">Group name<input required minLength="2" maxLength="36" value={newGroup.name} onChange={(event) => setNewGroup((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. The daily doodlers" /></label><label className="field-label">What will you study together?<input maxLength="60" value={newGroup.topic} onChange={(event) => setNewGroup((current) => ({ ...current, topic: event.target.value }))} placeholder="e.g. Calculus and problem solving" /></label><fieldset className="field-label group-visibility-field"><legend>Who can join?</legend><div className="group-visibility-options" role="radiogroup" aria-label="Who can join this group?"><button type="button" role="radio" aria-checked={newGroup.visibility === 'public'} className={`group-visibility-option ${newGroup.visibility === 'public' ? 'is-selected' : ''}`} onClick={() => setNewGroup((current) => ({ ...current, visibility: 'public' }))}><span className="group-visibility-indicator" aria-hidden="true">{newGroup.visibility === 'public' ? '✓' : ''}</span><span className="group-visibility-copy"><strong>Public</strong><small>Anyone can discover and join</small></span></button><button type="button" role="radio" aria-checked={newGroup.visibility === 'private'} className={`group-visibility-option ${newGroup.visibility === 'private' ? 'is-selected' : ''}`} onClick={() => setNewGroup((current) => ({ ...current, visibility: 'private' }))}><span className="group-visibility-indicator" aria-hidden="true">{newGroup.visibility === 'private' ? '✓' : ''}</span><span className="group-visibility-copy"><strong>Private</strong><small>Only people with an invitation code can join</small></span></button></div></fieldset>{formError && <p className="form-error" role="alert">{formError}</p>}<button className="button-dark button-full" type="submit" disabled={groupSubmitting}><Users size={17} /> {groupSubmitting ? 'Creating group…' : 'Create group'}</button></form>
      </Dialog>

      <Dialog open={dialog === 'leave-group'} onClose={closeDialog} title="Take a little break?">
        <div className="form-dialog"><p className="dialog-description">Leave {pendingGroup?.name || 'this group'} for now? If you created the group, ownership will pass to its longest-standing member.</p><div className="confirmation-actions"><button className="button-outline" onClick={closeDialog}>Cancel</button><button className="button-danger" onClick={() => leaveGroup(pendingGroup)}>Leave group</button></div></div>
      </Dialog>

      <Dialog open={Boolean(pendingDeletePost)} onClose={() => { if (!postDeleting) setPendingDeletePost(null) }} title="Delete this post?">
        <div className="form-dialog">
          <p className="dialog-description">This will permanently remove your post from the Community, including its comments and likes. This can't be undone.</p>
          <div className="delete-post-preview"><strong>Your post</strong><p>{pendingDeletePost?.text}</p></div>
          <div className="dialog-actions"><button className="button-outline" type="button" onClick={() => setPendingDeletePost(null)} disabled={postDeleting}>Cancel</button><button className="button-danger" type="button" onClick={deleteCommunityPost} disabled={postDeleting}>{postDeleting ? 'Deleting…' : 'Delete post'}</button></div>
        </div>
      </Dialog>

      <Dialog open={dialog === 'share-win'} onClose={closeDialog} title="Create a post">
        <form className="form-dialog" onSubmit={shareWin}><p className="dialog-description">Share an update with your community.</p><label className="field-label">Your update<textarea name="win" required rows="4" maxLength="220" placeholder="What have you been working on?" /></label>{formError && <p className="form-error" role="alert">{formError}</p>}<p className="share-privacy"><ShieldCheck size={14} /> Shared with the DailyStreak community</p><button className="button-dark button-full" type="submit"><Send size={16} /> Post update</button></form>
      </Dialog>

      <Dialog open={dialog === 'edit-profile'} onClose={closeDialog} title="Your profile">
        <form className="form-dialog profile-edit-form" onSubmit={handleProfileSubmit}>
          <label className="field-label">Name<input name="name" defaultValue={profile.name} maxLength="50" required /></label>
          <label className="field-label">Username<input name="username" defaultValue={profile.username} maxLength="24" required /></label>
          <label className="field-label">About you<textarea name="bio" defaultValue={profile.bio || ''} maxLength="160" rows="3" placeholder="A little about what you're working toward…" /></label>
          <label className="field-label">Profile visibility<select name="visibility" defaultValue={profile.visibility || 'private'}><option value="private">Private — only you can see your profile details</option><option value="public">Public — allow others to view your progress</option></select></label>
          <label className="field-label">Profile picture<input name="avatar" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
            const file = event.target.files?.[0]
            if (!file) return
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setFormError('Choose a JPEG, PNG, or WebP image.'); return }
            if (file.size > 2 * 1024 * 1024) { setFormError('Choose an image smaller than 2 MB.'); return }
            const reader = new FileReader()
            reader.onload = () => setProfileAvatarData(String(reader.result || ''))
            reader.onerror = () => setFormError('The selected image could not be read.')
            reader.readAsDataURL(file)
          }} /></label>
          {profileAvatarData && <div className="profile-avatar-preview"><img src={profileAvatarData} alt="Selected profile preview" /><span>New profile picture selected</span></div>}
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <button className="button-dark button-full" type="submit"><Check size={16} /> Save changes</button>
          <p className="mock-note">Profile details and visibility are saved to your account. Email cannot be changed here.</p>
        </form>
      </Dialog>
      </div>
    </>
  )
}