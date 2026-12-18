import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveMusicLink, spotifyEmbedUrl } from './spotify.js'

test('builds official Spotify embeds for track, playlist, and album links', () => {
  assert.equal(spotifyEmbedUrl('https://open.spotify.com/track/0123456789abcdefghij?si=share'), 'https://open.spotify.com/embed/track/0123456789abcdefghij')
  assert.equal(spotifyEmbedUrl('https://open.spotify.com/intl-en/playlist/0123456789abcdefghij'), 'https://open.spotify.com/embed/playlist/0123456789abcdefghij')
  assert.equal(spotifyEmbedUrl('https://open.spotify.com/album/0123456789abcdefghij'), 'https://open.spotify.com/embed/album/0123456789abcdefghij')
})

test('resolves YouTube videos, shorts, and playlists to privacy-enhanced embeds', () => {
  assert.equal(resolveMusicLink('https://www.youtube.com/watch?v=abcdefghijk').embedUrl, 'https://www.youtube-nocookie.com/embed/abcdefghijk')
  assert.equal(resolveMusicLink('https://youtu.be/abcdefghijk').provider, 'YouTube')
  assert.equal(resolveMusicLink('https://music.youtube.com/playlist?list=PL1234567890').embedUrl, 'https://www.youtube-nocookie.com/embed/videoseries?list=PL1234567890')
})

test('resolves SoundCloud links through its official widget', () => {
  const result = resolveMusicLink('https://soundcloud.com/artist/track')
  assert.equal(result.provider, 'SoundCloud')
  assert.match(result.embedUrl, /^https:\/\/w\.soundcloud\.com\/player\//)
})

test('supports secure direct audio URLs', () => {
  assert.equal(resolveMusicLink('https://cdn.example.com/focus.mp3').kind, 'audio')
  assert.equal(resolveMusicLink('http://cdn.example.com/focus.mp3'), null)
})

test('rejects unsupported, malformed, and unsafe links', () => {
  assert.equal(resolveMusicLink('https://open.spotify.com/artist/0123456789abcdefghij'), null)
  assert.equal(resolveMusicLink('https://not-spotify.example/track/0123456789abcdefghij'), null)
  assert.equal(resolveMusicLink('javascript:alert(1)'), null)
  assert.equal(resolveMusicLink('not a URL'), null)
})
