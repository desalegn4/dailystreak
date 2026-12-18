function safeHttpsUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

export function resolveMusicLink(value) {
  const url = safeHttpsUrl(String(value || '').trim())
  if (!url) return null

  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const path = url.pathname.split('/').filter(Boolean)

  if (host === 'open.spotify.com') {
    const parts = [...path]
    if (parts[0]?.startsWith('intl-')) parts.shift()
    if (parts[0] === 'embed') parts.shift()
    const [type, id] = parts
    if (!['track', 'playlist', 'album'].includes(type) || !/^[A-Za-z0-9]{10,40}$/.test(id || '')) return null
    return {
      provider: 'Spotify',
      kind: 'embed',
      embedUrl: `https://open.spotify.com/embed/${type}/${id}`,
      externalUrl: url.href,
      height: type === 'playlist' ? 352 : 152,
    }
  }

  if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(host)) {
    let videoId = ''
    let playlistId = url.searchParams.get('list') || ''
    if (host === 'youtu.be') videoId = path[0] || ''
    else if (path[0] === 'watch') videoId = url.searchParams.get('v') || ''
    else if (['embed', 'shorts', 'live'].includes(path[0])) videoId = path[1] || ''
    if (videoId && !/^[A-Za-z0-9_-]{11}$/.test(videoId)) return null
    if (playlistId && !/^[A-Za-z0-9_-]{10,80}$/.test(playlistId)) return null
    if (!videoId && !playlistId) return null
    const params = new URLSearchParams()
    if (playlistId) params.set('list', playlistId)
    if (videoId && playlistId) params.set('list', playlistId)
    const embedUrl = videoId
      ? `https://www.youtube-nocookie.com/embed/${videoId}${playlistId ? `?${params.toString()}` : ''}`
      : `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(playlistId)}`
    return { provider: 'YouTube', kind: 'embed', embedUrl, externalUrl: url.href, height: 230 }
  }

  if (host === 'soundcloud.com' || host === 'on.soundcloud.com') {
    if (!path.length) return null
    const canonical = new URL(url.href)
    canonical.hash = ''
    canonical.search = ''
    return {
      provider: 'SoundCloud',
      kind: 'embed',
      embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(canonical.href)}&visual=true`,
      externalUrl: url.href,
      height: 300,
    }
  }

  if (/\.(mp3|m4a|aac|ogg|oga|wav|flac)(?:$)/i.test(url.pathname)) {
    return { provider: 'Direct audio', kind: 'audio', embedUrl: url.href, externalUrl: url.href, height: 64 }
  }

  return null
}

export function spotifyEmbedUrl(value) {
  const resolved = resolveMusicLink(value)
  return resolved?.provider === 'Spotify' ? resolved.embedUrl : ''
}
