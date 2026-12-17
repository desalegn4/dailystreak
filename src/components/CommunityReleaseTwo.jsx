import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Award, Bell, Bookmark, Check, Clock3, Compass,
  Flame, Heart, LockKeyhole, MessageCircle, Search, Sparkles, Trophy,
  UserPlus, Users, X, Zap,
} from 'lucide-react'
import { apiRequest } from '../lib/api'

function initials(name = '') {
  return String(name).split(/\s+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase() || '?'
}
function Avatar({ name, src = '' }) {
  return <span className="community-r2-avatar">{src ? <img src={src} alt="" /> : initials(name)}</span>
}
function hours(seconds = 0) {
  const value = Math.max(0, Math.floor(Number(seconds) / 3600))
  return value.toLocaleString()
}
function notificationText(type) {
  return ({
    follow: 'started following you',
    follow_request: 'requested to follow you',
    follow_accepted: 'accepted your follow request',
    like: 'liked your post',
    comment: 'commented on your post',
    achievement: 'unlocked an achievement',
    milestone: 'reached a streak milestone',
  })[type] || 'interacted with your community'
}
function achievementLabel(key) {
  return ({
    'first-spark': 'First Step',
    'week-warrior': 'Consistent',
    'focus-keeper': 'Focus Keeper',
    bookworm: 'Bookworm',
    'good-company': 'Good Company',
    'thirty-day-legend': 'Dedicated',
    'perfect-month': 'Perfect Month',
    trailblazer: 'First Victory',
    century: 'Century',
    'xp-hunter': 'XP Hunter',
  })[key] || String(key).replaceAll('-', ' ')
}

export default function CommunityReleaseTwo({
  profile, section, onSectionChange, profileHandle, onProfileHandleChange,
  following = [], onFollow, onOpenPost, onNotify, children,
}) {
  const [catalog, setCatalog] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [people, setPeople] = useState([])
  const [discoverCursor, setDiscoverCursor] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [notificationCursor, setNotificationCursor] = useState(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [savedPosts, setSavedPosts] = useState([])
  const [savedCursor, setSavedCursor] = useState(null)
  const [member, setMember] = useState(null)
  const [loading, setLoading] = useState(false)
  const [savingInterests, setSavingInterests] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const selectedCount = selectedIds.length
  const selectedInterestNames = useMemo(
    () => catalog.filter(item => selectedIds.includes(item.id)).map(item => item.name),
    [catalog, selectedIds],
  )

  useEffect(() => {
    let active = true
    Promise.all([
      apiRequest('/api/community/interests'),
      apiRequest('/api/community/interests/me'),
    ]).then(([all, mine]) => {
      if (!active) return
      const ids = (mine.interests || []).map(item => item.id)
      setSelectedIds(ids)
      setCatalog((all.interests || []).map(item => ({ ...item, selected: ids.includes(item.id) })))
    }).catch(error => {
      if (active) setError(error.message || 'Interests could not be loaded.')
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (section !== 'discover' || !selectedCount) return undefined
    let active = true
    setLoading(true)
    setError('')
    apiRequest('/api/community/discover?limit=20').then(data => {
      if (!active) return
      setPeople(data.people || [])
      setDiscoverCursor(data.nextCursor || null)
    }).catch(error => {
      if (active) setError(error.message || 'People could not be discovered.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [section, selectedCount, selectedIds.join(',')])

  useEffect(() => {
    let active = true
    const loadUnreadCount = async () => {
      try {
        const data = await apiRequest('/api/community/notifications?limit=1')
        if (active) setUnreadCount(Number(data.unreadCount || 0))
      } catch { /* The notification destination will show a retryable error if needed. */ }
    }
    void loadUnreadCount()
    const timer = window.setInterval(loadUnreadCount, 45000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])

  useEffect(() => {
    if (section !== 'notifications') return undefined
    let active = true
    let busy = false
    const load = async () => {
      if (busy) return
      busy = true
      try {
        const data = await apiRequest('/api/community/notifications?limit=30')
        if (!active) return
        setNotifications(data.notifications || [])
        setNotificationCursor(data.nextCursor || null)
        setUnreadCount(Number(data.unreadCount || 0))
      } catch (loadError) {
        if (active) setError(loadError.message || 'Notifications could not be loaded.')
      } finally { busy = false }
    }
    setError('')
    void load()
    const timer = window.setInterval(load, 30000)
    return () => { active = false; window.clearInterval(timer) }
  }, [section])

  useEffect(() => {
    if (section !== 'saved') return undefined
    let active = true
    setLoading(true)
    setError('')
    apiRequest('/api/community/saved?limit=30').then(data => {
      if (active) {
        setSavedPosts(data.posts || [])
        setSavedCursor(data.nextCursor || null)
      }
    }).catch(loadError => {
      if (active) setError(loadError.message || 'Saved posts could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [section])

  useEffect(() => {
    if (section !== 'profile') return undefined
    let active = true
    setLoading(true)
    setMember(null)
    setError('')
    const handle = profileHandle || profile?.username
    apiRequest('/api/community/profile?handle=' + encodeURIComponent(handle || '')).then(data => {
      if (active) setMember(data.profile || null)
    }).catch(loadError => {
      if (active) setError(loadError.message || 'This profile could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [section, profileHandle, profile?.username])

  const toggleInterest = (id) => {
    setSelectedIds(current => current.includes(id)
      ? current.filter(value => value !== id)
      : current.length >= 10 ? current : [...current, id])
  }

  const saveInterests = async () => {
    setSavingInterests(true)
    setError('')
    try {
      await apiRequest('/api/community/interests/me', { method: 'PUT', body: { interestIds: selectedIds } })
      setCatalog(current => current.map(item => ({ ...item, selected: selectedIds.includes(item.id) })))
      const data = await apiRequest('/api/community/discover?limit=20')
      setPeople(data.people || [])
      setDiscoverCursor(data.nextCursor || null)
      onNotify?.('Your interests have been updated.')
    } catch (saveError) {
      setError(saveError.message || 'Your interests could not be saved.')
    } finally { setSavingInterests(false) }
  }

  const loadMorePeople = async () => {
    if (!discoverCursor || loading) return
    setLoading(true)
    try {
      const data = await apiRequest('/api/community/discover?limit=20&cursor=' + encodeURIComponent(discoverCursor))
      setPeople(current => [...current, ...(data.people || []).filter(person => !current.some(existing => existing.id === person.id))])
      setDiscoverCursor(data.nextCursor || null)
    } catch (loadError) {
      setError(loadError.message || 'More people could not be loaded.')
    } finally { setLoading(false) }
  }

  const loadMoreNotifications = async () => {
    if (!notificationCursor || loading) return
    setLoading(true)
    try {
      const data = await apiRequest('/api/community/notifications?limit=30&cursor=' + encodeURIComponent(notificationCursor))
      setNotifications(current => [...current, ...(data.notifications || []).filter(item => !current.some(existing => existing.id === item.id))])
      setNotificationCursor(data.nextCursor || null)
      setUnreadCount(Number(data.unreadCount || 0))
    } catch (loadError) {
      setError(loadError.message || 'More notifications could not be loaded.')
    } finally { setLoading(false) }
  }

  const loadMoreSaved = async () => {
    if (!savedCursor || loading) return
    setLoading(true)
    try {
      const data = await apiRequest('/api/community/saved?limit=30&cursor=' + encodeURIComponent(savedCursor))
      setSavedPosts(current => [...current, ...(data.posts || []).filter(post => !current.some(existing => existing.id === post.id))])
      setSavedCursor(data.nextCursor || null)
    } catch (loadError) {
      setError(loadError.message || 'More saved posts could not be loaded.')
    } finally { setLoading(false) }
  }

  const followPerson = async (handle) => {
    if (!onFollow) return
    await onFollow(handle)
    if (section === 'profile') {
      try {
        const data = await apiRequest('/api/community/profile?handle=' + encodeURIComponent(profileHandle || profile?.username || ''))
        setMember(data.profile || null)
      } catch (loadError) {
        setError(loadError.message || 'This profile could not be refreshed.')
      }
      return
    }
    try {
      const data = await apiRequest('/api/community/discover?limit=20')
      setPeople(data.people || [])
      setDiscoverCursor(data.nextCursor || null)
    } catch { /* The relationship action already reports its own result. */ }
  }

  const markRead = async (notification) => {
    if (notification.readAt) return
    try {
      await apiRequest('/api/community/notifications', { method: 'PATCH', body: { notificationId: notification.id, read: true } })
      setNotifications(current => current.map(item => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item))
      setUnreadCount(count => Math.max(0, count - 1))
    } catch (markError) {
      onNotify?.(markError.message || 'Notification could not be marked as read.')
    }
  }

  const openNotification = async (notification) => {
    await markRead(notification)
    if (notification.entityType === 'post' && notification.entityId) {
      onOpenPost?.(notification.entityId)
      return
    }
    if (notification.entityType === 'follow_request') {
      onSectionChange('feed')
      onNotify?.('Review the follow request in your Community feed.')
      return
    }
    const handle = notification.actor?.handle
    if (handle) {
      onProfileHandleChange(handle)
      onSectionChange('profile')
    }
  }

  const removeSaved = async (postId) => {
    try {
      await apiRequest('/api/community/saved', { method: 'DELETE', body: { postId } })
      setSavedPosts(current => current.filter(post => post.id !== postId))
      onNotify?.('Removed from your saved posts.')
    } catch (removeError) {
      onNotify?.(removeError.message || 'The post could not be removed.')
    }
  }

  const openProfile = (handle) => {
    onProfileHandleChange(handle)
    onSectionChange('profile')
  }

  const filteredCatalog = catalog.filter(item => {
    const term = search.trim().toLowerCase()
    return !term || item.name.toLowerCase().includes(term) || item.category.toLowerCase().includes(term)
  })

  return <section className="community-r2">
    <nav className="community-r2-nav" aria-label="Community destinations">
      <button type="button" className={section === 'feed' ? 'active' : ''} onClick={() => onSectionChange('feed')}><Users size={16} /> Feed</button>
      <button type="button" className={section === 'discover' ? 'active' : ''} onClick={() => onSectionChange('discover')}><Compass size={16} /> Discover</button>
      <button type="button" className={section === 'saved' ? 'active' : ''} onClick={() => onSectionChange('saved')}><Bookmark size={16} /> Saved</button>
      <button type="button" className={section === 'notifications' ? 'active' : ''} onClick={() => onSectionChange('notifications')}><Bell size={16} /> Notifications{unreadCount > 0 && <i>{unreadCount > 99 ? '99+' : unreadCount}</i>}</button>
    </nav>

    {section === 'feed' && children}

    {section === 'discover' && <div className="community-r2-page">
      <header className="community-r2-heading"><div><span className="eyebrow">PEOPLE WHO SHARE YOUR CURIOSITY</span><h2 className="font-display">Discover your people</h2><p>Find learners who care about the same things you do.</p></div><span className="community-r2-heading-mark"><Compass size={22} /></span></header>
      <section className="community-r2-panel">
        <div className="community-r2-panel-head"><div><strong>Your interests</strong><small>Choose up to 10. Shared interests shape your recommendations.</small></div><span>{selectedCount}/10</span></div>
        <div className="community-r2-interest-tools"><label><Search size={15} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Find an interest…" aria-label="Find an interest" /></label><button type="button" className="button-lime" onClick={saveInterests} disabled={savingInterests}>{savingInterests ? 'Saving…' : 'Save interests'}</button></div>
        <div className="community-r2-interest-list">{filteredCatalog.map(item => <button type="button" key={item.id} className={selectedIds.includes(item.id) ? 'selected' : ''} aria-pressed={selectedIds.includes(item.id)} onClick={() => toggleInterest(item.id)}><span>{item.name}</span>{selectedIds.includes(item.id) ? <Check size={14} /> : <PlusIcon />}</button>)}</div>
        <small className="community-r2-hint">You can change these whenever your interests grow or change.</small>
      </section>
      <div className="community-r2-section-title"><div><span className="eyebrow">BASED ON YOUR INTERESTS</span><h3 className="font-display">People to meet</h3></div><span>{people.length} suggested</span></div>
      {selectedCount === 0
        ? <div className="community-r2-empty"><Sparkles size={22} /><strong>Start with what interests you.</strong><p>Select a few topics above and we’ll find learners who share them.</p></div>
        : loading && !people.length
          ? <div className="community-r2-empty">Finding learners who share your interests…</div>
          : people.length
            ? <div className="community-r2-people">{people.map(person => <article className="community-r2-person" key={person.id}>
                <button type="button" className="community-r2-person-main" onClick={() => openProfile(person.handle)}>
                  <Avatar name={person.name} src={person.avatarUrl} />
                  <span><strong>{person.name}</strong><small>{person.handle}</small><em>{person.sharedInterests.join(' · ')}</em></span>
                </button>
                <button type="button" className="community-r2-follow" onClick={() => followPerson(person.handle)}>{person.visibility === 'private' ? 'Request' : 'Follow'}</button>
              </article>)}</div>
            : <div className="community-r2-empty"><Users size={22} /><strong>No matches just yet.</strong><p>Try adding another interest. New members may appear as the community grows.</p></div>}
      {discoverCursor && <button type="button" className="button-outline community-r2-load" onClick={loadMorePeople} disabled={loading}>{loading ? 'Loading…' : 'Load more people'}</button>}
      {error && <p className="community-r2-error" role="alert">{error}</p>}
    </div>}

    {section === 'notifications' && <div className="community-r2-page">
      <header className="community-r2-heading"><div><span className="eyebrow">YOUR COMMUNITY, IN THE LOOP</span><h2 className="font-display">Notifications</h2><p>Little moments from people in your corner.</p></div><span className="community-r2-heading-mark"><Bell size={22} /></span></header>
      <div className="community-r2-inbox-head"><span>{unreadCount ? unreadCount + ' unread' : 'All caught up'}</span>{unreadCount > 0 && <button type="button" onClick={async () => {
        try {
          await apiRequest('/api/community/notifications', { method: 'PATCH', body: { markAllRead: true } })
          setNotifications(current => current.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() })))
          setUnreadCount(0)
        } catch (markError) { onNotify?.(markError.message || 'Notifications could not be updated.') }
      }}>Mark all as read</button>}</div>
      {notifications.length ? <div className="community-r2-notifications">{notifications.map(item => <button type="button" key={item.id} className={item.readAt ? '' : 'unread'} onClick={() => openNotification(item)}>
        <Avatar name={item.actor.name} src={item.actor.avatarUrl} />
        <span className="community-r2-notification-copy"><strong>{item.actor.name}</strong> {notificationText(item.type)}<small>{new Date(item.createdAt).toLocaleString()}</small></span>
        {item.type === 'like' ? <Heart size={17} /> : item.type === 'comment' ? <MessageCircle size={17} /> : item.type === 'achievement' || item.type === 'milestone' ? <Trophy size={17} /> : <UserPlus size={17} />}
        {!item.readAt && <i className="community-r2-unread-dot" />}
      </button>)}</div> : <div className="community-r2-empty"><Bell size={22} /><strong>No notifications yet.</strong><p>When people follow you, react to your posts or reach milestones, you’ll see it here.</p></div>}
      {notificationCursor && <button type="button" className="button-outline community-r2-load" onClick={loadMoreNotifications} disabled={loading}>{loading ? 'Loading…' : 'Load older notifications'}</button>}
      {error && <p className="community-r2-error" role="alert">{error}</p>}
    </div>}

    {section === 'saved' && <div className="community-r2-page">
      <header className="community-r2-heading"><div><span className="eyebrow">KEEP THE GOOD ONES CLOSE</span><h2 className="font-display">Saved posts</h2><p>Your private collection of ideas and moments worth revisiting.</p></div><span className="community-r2-heading-mark"><Bookmark size={22} /></span></header>
      {loading && !savedPosts.length ? <div className="community-r2-empty">Loading your saved posts…</div>
        : savedPosts.length ? <div className="community-r2-saved">{savedPosts.map(post => <article className="community-r2-saved-card" key={post.id}>
            <button type="button" className="community-r2-saved-open" onClick={() => onOpenPost?.(post.id)}>
              <span className="community-r2-saved-author"><Avatar name={post.name} src={post.avatarUrl} /><span><strong>{post.name}</strong><small>{post.handle} · {post.time}</small></span></span>
              <p>{post.text}</p>
              {post.image && <img src={post.image} alt="Saved community post" />}
              {post.challenge && <small className="community-r2-challenge">{post.challenge}</small>}
              <span className="community-r2-post-meta"><Heart size={14} /> {post.likes} · <MessageCircle size={14} /> {post.commentCount} comments</span>
            </button>
            <button type="button" className="community-r2-unsave" onClick={() => removeSaved(post.id)} aria-label="Remove saved post"><Bookmark size={17} fill="currentColor" /></button>
          </article>)}</div>
        : <div className="community-r2-empty"><Bookmark size={22} /><strong>Your saved space is empty.</strong><p>Save a community post when you want to come back to it later.</p></div>}
      {savedCursor && <button type="button" className="button-outline community-r2-load" onClick={loadMoreSaved} disabled={loading}>{loading ? 'Loading…' : 'Load more saved posts'}</button>}
      {error && <p className="community-r2-error" role="alert">{error}</p>}
    </div>}

    {section === 'profile' && <div className="community-r2-page">
      <button type="button" className="community-r2-back" onClick={() => onSectionChange('feed')}><ArrowLeft size={15} /> Back to community</button>
      {loading ? <div className="community-r2-empty">Loading profile…</div>
        : member ? <div className="community-r2-member-profile">
          <header className="community-r2-member-head">
            <Avatar name={member.name} src={member.avatarUrl} />
            <div><span className="eyebrow">{member.visibility === 'private' ? 'PRIVATE MEMBER' : 'DAILYSTREAK MEMBER'}</span><h2 className="font-display">{member.name}</h2><p>{member.username}</p>{member.bio && <p className="community-r2-member-bio">{member.bio}</p>}</div>
            {!member.relationship.isOwner && <button type="button" className="button-lime" disabled={member.relationship.requestPending} onClick={() => followPerson(member.username)}>{member.relationship.following ? 'Following' : member.relationship.requestPending ? 'Requested' : 'Follow'}</button>}
          </header>
          <div className="community-r2-counts"><span><strong>{member.counts.followers}</strong><small>Followers</small></span><span><strong>{member.counts.following}</strong><small>Following</small></span><span><strong>{member.counts.posts}</strong><small>Posts</small></span></div>
          <section className="community-r2-profile-section"><div className="community-r2-section-title"><div><span className="eyebrow">THE WORK BEHIND THE GROWTH</span><h3 className="font-display">Learning journey</h3></div></div>
            <div className="community-r2-stats">
              <div><Flame size={17} /><strong>{member.stats.currentStreak}</strong><small>Day streak</small></div>
              <div><Clock3 size={17} /><strong>{hours(member.stats.totalFocusSeconds)}h</strong><small>Focus time</small></div>
              <div><Zap size={17} /><strong>{Number(member.stats.totalXp).toLocaleString()}</strong><small>Total XP</small></div>
              <div><Award size={17} /><strong>{member.stats.achievementCount}</strong><small>Achievements</small></div>
            </div>
          </section>
          {member.interests.length > 0 && <section className="community-r2-profile-section"><div className="community-r2-section-title"><div><span className="eyebrow">WHAT THEY CARE ABOUT</span><h3 className="font-display">Interests</h3></div></div><div className="community-r2-profile-interests">{member.interests.map(item => <span key={item.id}>{item.name}</span>)}</div></section>}
          {member.achievements.length > 0 && <section className="community-r2-profile-section"><div className="community-r2-section-title"><div><span className="eyebrow">MILESTONES</span><h3 className="font-display">Achievements</h3></div></div><div className="community-r2-achievements">{member.achievements.map(item => <span key={item.key}><Trophy size={14} /> {achievementLabel(item.key)}</span>)}</div></section>}
          <section className="community-r2-profile-section"><div className="community-r2-section-title"><div><span className="eyebrow">SHARED WITH THE COMMUNITY</span><h3 className="font-display">Posts</h3></div></div>
            {member.posts.length ? <div className="community-r2-profile-posts">{member.posts.map(post => <button type="button" key={post.id} onClick={() => onOpenPost?.(post.id)}><p>{post.text}</p>{post.image && <img src={post.image} alt="Community post" />}<small>{post.time} · {post.likes} likes · {post.commentCount} comments</small></button>)}</div> : <div className="community-r2-empty"><MessageCircle size={20} /><strong>No public posts yet.</strong></div>}
          </section>
        </div>
        : <div className="community-r2-empty"><LockKeyhole size={22} /><strong>This profile is unavailable.</strong><p>The account may be private, blocked or no longer available.</p></div>}
      {error && <p className="community-r2-error" role="alert">{error}</p>}
    </div>}
  </section>
}

function PlusIcon() {
  return <span className="community-r2-plus" aria-hidden="true">+</span>
}
