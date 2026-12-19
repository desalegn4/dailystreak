import { useCallback, useEffect, useMemo, useState } from 'react'
import { Camera, CameraOff, ArrowLeft, BookOpen, CheckCircle2, MessageCircle, Send, Users, RefreshCw } from 'lucide-react'
import { apiRequest } from '../lib/api'
import Dialog from './Dialog'
import StudyCamera, { CameraVideo } from './StudyCamera'

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase()
}
function countdown(seconds) {
  const value = Math.max(0, Number(seconds) || 0)
  const minutes = Math.floor(value / 60)
  return `${String(minutes).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

export default function StudyRoom({ group, profile, onBack, onLeave, notify }) {
  const [room, setRoom] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [now, setNow] = useState(Date.now())
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false)
  const [leaving, setLeaving] = useState(false)

  const refresh = useCallback(async (quiet = false) => {
    if (!group?.id) return
    try {
      const data = await apiRequest(`/api/groups/room?groupId=${encodeURIComponent(group.id)}`)
      setRoom({ ...data, loadedAt: Date.now() })
      setError('')
    } catch (err) {
      setError(err.message || 'The study room could not be loaded.')
    } finally {
      if (!quiet) setLoading(false)
    }
  }, [group?.id])

  useEffect(() => {
    setLoading(true)
    refresh()
    const poll = window.setInterval(() => refresh(true), 10000)
    const heartbeat = () => apiRequest('/api/groups/room', { method: 'POST', body: { action: 'heartbeat', groupId: group.id } }).catch(() => {})
    heartbeat()
    const presence = window.setInterval(heartbeat, 20000)
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => { window.clearInterval(poll); window.clearInterval(presence); window.clearInterval(tick) }
  }, [refresh])

  const members = room?.members || []
  const posts = room?.posts || []
  const activeCount = members.filter(person => person.status === 'active').length
  const sendPost = async (event) => {
    event.preventDefault()
    const body = message.trim()
    if (!body || sending) return
    setSending(true)
    try {
      await apiRequest('/api/groups/room', { method: 'POST', body: { groupId: group.id, body } })
      setMessage('')
      await refresh(true)
    } catch (err) {
      notify?.(err.message || 'Your message could not be sent.')
    } finally {
      setSending(false)
    }
  }



  if (loading) return <section className="study-room-loading"><RefreshCw size={20} /> Opening your study room…</section>
  if (error && !room) return <section className="study-room-error"><button className="study-back-button" onClick={onBack}><ArrowLeft size={17}/> Back to groups</button><h2>We couldn't open this room</h2><p>{error}</p><button className="button-lime" onClick={() => refresh()}>Try again</button></section>

  return <section className="study-room">
    <div className="study-room-top-actions"><button className="study-back-button" onClick={onBack}><ArrowLeft size={17}/> Back to groups</button><button type="button" className="study-leave-button" onClick={() => setLeaveDialogOpen(true)} disabled={leaving}>Leave room</button></div>
    <Dialog open={leaveDialogOpen} onClose={() => { if (!leaving) setLeaveDialogOpen(false) }} title="Leave this study room?">
      <div className="form-dialog study-leave-dialog">
        <p className="dialog-description">You'll no longer be a member of {group.name} or have access to its discussions and study activity.</p>
        {group.createdByMe && <p className="study-leave-note">{members.length <= 1 ? 'You are the only member. Leaving will delete this study room.' : 'As the room owner, ownership will transfer to the longest-standing member.'}</p>}
        <div className="study-leave-dialog-actions">
          <button type="button" className="button-outline" onClick={() => setLeaveDialogOpen(false)} disabled={leaving}>Stay here</button>
          <button type="button" className="study-leave-confirm" disabled={leaving} onClick={async () => { if (leaving) return; setLeaving(true); try { const success = await onLeave?.(); if (success) setLeaveDialogOpen(false) } finally { setLeaving(false) } }}>{leaving ? 'Leaving…' : 'Leave room'}</button>
        </div>
      </div>
    </Dialog>
    <header className="study-room-header">
      <div className="study-room-emblem"><BookOpen size={30}/></div>
      <div className="study-room-title">
        <span className="eyebrow">STUDY ROOM</span>
        <h1 className="font-display">{room?.group?.name || group.name}</h1>
        <p>{room?.group?.topic || group.topic || 'Study together, at your own pace.'}</p>
        <div className="study-room-meta"><span><Users size={14}/> {members.length}/10 members</span><span><BookOpen size={14}/> {room?.group?.visibility === 'private' ? 'Private group' : 'Public group'}</span></div>
      </div>
      <div className="study-live-pill"><i/> {activeCount} studying now</div>
    </header>

    <div className="study-room-layout">
      <div className="study-room-main">
        <StudyCamera key={group.id} groupId={group.id} notify={notify}>{(tracks, cameraControls) => <>
          <div className="study-member-grid">
            {members.map(person => {
              const status = person.status || 'online'
              const remaining = status === 'active' ? Math.max(0, Number(person.remainingSeconds) - Math.floor((now - (room?.loadedAt || now)) / 1000)) : Number(person.remainingSeconds || 0)
              const camera = tracks[person.id]
              return <article className={`study-member-card study-gallery-member ${camera ? "has-live-video" : ""} study-member-${status}`} key={person.id}>
                {camera ? <div className="study-member-video"><CameraVideo track={camera.track} local={camera.local}/></div> : <div className="study-member-avatar-wrap">
                  {person.username && person.id !== profile?.id
                    ? <a href={`/profile/${encodeURIComponent(String(person.username).replace(/^@/, ''))}`} aria-label={`Open ${person.name}'s study profile`}>
                        {person.avatarUrl ? <img className="study-member-avatar" src={person.avatarUrl} alt={person.name}/> : <span className="study-member-avatar study-member-initials">{initials(person.name)}</span>}
                      </a>
                    : person.avatarUrl ? <img className="study-member-avatar" src={person.avatarUrl} alt={person.name}/> : <span className="study-member-avatar study-member-initials">{initials(person.name)}</span>}
                  <i className="study-status-dot" aria-label={status}/>
                </div>}
                {person.id === profile?.id && <button type="button" className="study-tile-camera-toggle" onClick={cameraControls.toggle} aria-label={cameraControls.state === 'off' ? 'Turn your camera on' : 'Turn your camera off'} title={cameraControls.state === 'off' ? 'Turn camera on' : 'Turn camera off'}>
                  {cameraControls.state === 'off' ? <CameraOff size={18}/> : <Camera size={18}/>}
                  <span>{cameraControls.state === 'off' ? 'Camera on' : 'Camera off'}</span>
                </button>}
                <span className={'study-member-camera-status' + (camera ? ' is-sharing' : '')}>{camera ? '● Video live' : 'No video'}</span>
                <strong className="study-member-name">{person.username && person.id !== profile?.id
                  ? <a href={`/profile/${encodeURIComponent(String(person.username).replace(/^@/, ''))}`}>{person.name}</a>
                  : person.name}{person.id === profile?.id ? ' · You' : ''}</strong>
                <span className="study-member-state">{status === 'active' ? 'Focusing' : status === 'paused' ? 'On break' : status === 'finished' ? 'Finished' : status === 'offline' ? 'Offline' : 'Online'}</span>
                {status === 'active' && <strong className="study-member-countdown" aria-label={`${countdown(remaining)} remaining`}>{countdown(remaining)} left</strong>}
                {status === 'paused' && <span className="study-member-session-note">Taking a break</span>}
                {status === 'finished' && <span className="study-member-session-note">Session completed</span>}
                {status === 'online' && <span className="study-member-session-note">Ready when you are</span>}{status === 'offline' && <span className="study-member-session-note">Away for now</span>}
              </article>
            })}

          </div>
        </>}</StudyCamera>

        <section className="study-panel study-discussion">
          <div className="study-panel-heading"><div><span className="eyebrow">LEARN OUT LOUD</span><h2 className="font-display">Group discussion</h2></div><span className="study-panel-count">{posts.length} posts</span></div>
          <div className="study-post-list">
            {posts.length ? posts.map(post => <article className="study-post" key={post.id}>
                <a className="study-post-avatar-link" href={`/profile/${encodeURIComponent(String(post.username || '').replace(/^@/, ''))}`} aria-label={`Open ${post.name}'s study profile`}><span className="study-post-avatar">{post.avatarUrl ? <img src={post.avatarUrl} alt=""/> : initials(post.name)}</span></a>
                <div className="study-post-content"><div className="study-post-byline"><strong><a href={`/profile/${encodeURIComponent(String(post.username || '').replace(/^@/, ''))}`}>{post.name}</a></strong><time>{new Date(post.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time></div><p>{post.body}</p></div>
              </article>
            ) : <div className="study-discussion-empty"><MessageCircle size={22}/><strong>Start the conversation</strong><span>Share a comment with your group.</span></div>}
          </div>
          <form className="study-composer" onSubmit={sendPost}>
            <input value={message} onChange={event => setMessage(event.target.value)} maxLength={500} placeholder="Write a comment…" aria-label="Write a comment"/>
            <button type="submit" disabled={!message.trim() || sending} aria-label="Send message"><Send size={17}/></button>
          </form>
        </section>
      </div>

      <aside className="study-room-aside">
        <section className="study-panel study-progress-panel"><span className="eyebrow">ROOM ACTIVITY</span><h2 className="font-display">Studying together</h2><div className="study-progress-number">{activeCount}<small> / {members.length || 10}</small></div><div className="study-progress-track"><span style={{ width: `${members.length ? activeCount / members.length * 100 : 0}%` }}/></div><p>Members currently in a focus session</p><div className="study-room-stat"><span>Room capacity</span><strong>{members.length}/10</strong></div><div className="study-room-stat"><span>Available places</span><strong>{Math.max(0, 10 - members.length)}</strong></div><div className="study-weekly-goal"><div><span className="eyebrow">WEEKLY GROUP GOAL</span><strong>{room?.group?.weeklyCompletedSessions || 0} / {room?.group?.weeklyGoalSessions || 20} sessions</strong></div><div className="study-progress-track"><span style={{ width: `${Math.min(100, (Number(room?.group?.weeklyCompletedSessions || 0) / Number(room?.group?.weeklyGoalSessions || 20)) * 100)}%` }}/></div><p>Focus sessions completed by all members in the last 7 days.</p></div></section>
        <section className="study-panel study-room-guidelines"><CheckCircle2 size={20}/><h3>Room agreement</h3><p>Keep messages useful, kind, and connected to learning. Respect everyone's focus time.</p></section>
      </aside>
    </div>
  </section>
}
