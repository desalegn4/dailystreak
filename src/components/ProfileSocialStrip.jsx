import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import Dialog from './Dialog'
import { apiRequest } from '../lib/api'
import './profile-social-strip.css'

const keyOf = handle => String(handle || '').trim().replace(/^@/, '').toLowerCase()
const unique = handles => [...new Map((handles || []).filter(h => keyOf(h)).map(h => [keyOf(h), h])).values()]
const display = handle => '@' + String(handle).trim().replace(/^@/, '')
const href = handle => '/profile/' + encodeURIComponent(String(handle).trim().replace(/^@/, ''))

export default function ProfileSocialStrip({ followers = [], following = [], followerCount = 0, followingCount = 0 }) {
  const [list, setList] = useState('')
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState({})
  const followersList = useMemo(() => unique(followers), [followers])
  const followingList = useMemo(() => unique(following), [following])
  const stack = useMemo(() => unique([...followersList, ...followingList]).slice(0, 5), [followersList, followingList])
  const stackKey = stack.map(keyOf).join('|')

  // Existing follows response contains handles; use the existing public profile
  // endpoint for avatar artwork. Failed/private profiles retain an initials fallback.
  useEffect(() => {
    let active = true
    const handles = stackKey ? stackKey.split('|') : []
    Promise.all(handles.map(async handle => {
      try {
        const data = await apiRequest('/api/profile/' + encodeURIComponent(handle))
        return [handle, data.profile || {}]
      } catch { return [handle, {}] }
    })).then(entries => { if (active) setPeople(Object.fromEntries(entries)) })
    return () => { active = false }
  }, [stackKey])

  const selected = list === 'Followers' ? followersList : followingList
  const visible = selected.filter(handle => {
    const person = people[keyOf(handle)]
    const search = query.trim().toLowerCase()
    return !search || keyOf(handle).includes(search) || String(person?.name || '').toLowerCase().includes(search)
  })
  const avatar = handle => {
    const person = people[keyOf(handle)]
    const initials = (person?.name || keyOf(handle)).split(/[\s_.-]+/).filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase()
    return <span className="social-avatar" aria-hidden="true">{person?.avatarUrl ? <img src={person.avatarUrl} alt="" /> : initials}</span>
  }
  return <section className="profile-social-strip" aria-label="Social connections">
    <div className="social-strip-counts">
      <button type="button" onClick={() => { setList('Followers'); setQuery('') }} aria-haspopup="dialog"><strong>{followerCount}</strong> {followerCount === 1 ? 'Follower' : 'Followers'}</button>
      <button type="button" onClick={() => { setList('Following'); setQuery('') }} aria-haspopup="dialog"><strong>{followingCount}</strong> Following</button>
    </div>
    {stack.length > 0 && <div className="social-avatar-stack" aria-label="Connected accounts">{stack.map(handle => <button type="button" key={keyOf(handle)} aria-label={'View connections for ' + display(handle)} onClick={() => { setList(followersList.some(h => keyOf(h) === keyOf(handle)) ? 'Followers' : 'Following'); setQuery('') }}>{avatar(handle)}</button>)}</div>}
    {createPortal(<Dialog open={Boolean(list)} onClose={() => { setList(''); setQuery('') }} title={list || 'Connections'} className="social-connections-dialog">
      <div className="social-connections-list">
        {selected.length > 0 && <label className="social-connections-search">Search {list.toLowerCase()}<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name or username" /></label>}
        {visible.length ? visible.map(handle => <a key={keyOf(handle)} href={href(handle)} className="social-connection-row">
          {avatar(handle)}<span className="social-connection-copy"><strong>{people[keyOf(handle)]?.name || display(handle)}</strong><small>{display(handle)}</small></span>
        </a>) : <p>{selected.length ? `No ${list.toLowerCase()} match that search.` : `No ${list.toLowerCase() || 'connections'} yet.`}</p>}
      </div>
    </Dialog>, document.body)}
  </section>
}
