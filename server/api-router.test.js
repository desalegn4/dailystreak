import test from 'node:test'
import assert from 'node:assert/strict'
import { dispatchApiRequest, resolveApiRoute } from './api-router.js'

const routePaths = [
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/me',
  '/api/auth/password',
  '/api/challenges',
  '/api/challenges/join',
  '/api/community',
  '/api/community/comments',
  '/api/community/likes',
  '/api/community/actions',
  '/api/community/discover',
  '/api/community/interests',
  '/api/community/interests/me',
  '/api/community/profile',
  '/api/community/post',
  '/api/community/saved',
  '/api/community/notifications',
  '/api/health',
  '/api/groups',
  '/api/follows',
  '/api/achievements',
  '/api/leaderboard',
  '/api/profile',
  '/api/progress',
  '/api/sessions',
  '/api/sessions/c5187ee2-4e51-46d4-8cda-1f781e562001',
  '/api/challenges/c5187ee2-4e51-46d4-8cda-1f781e562001',
]

test('catch-all router resolves all existing API paths', () => {
  for (const path of routePaths) {
    assert.ok(resolveApiRoute(path)?.handler, `expected a handler for ${path}`)
  }
})

test('session item route passes the decoded session id to the existing handler', () => {
  const route = resolveApiRoute('/api/sessions/session%2Did')
  assert.equal(route.params.id, 'session-id')
  assert.equal(resolveApiRoute('/api/sessions/id/extra'), null)
  assert.equal(resolveApiRoute('/api/challenges/challenge-123')?.params.id, 'challenge-123')
  assert.equal(resolveApiRoute('/api/unknown'), null)
  assert.equal(resolveApiRoute('/apiary/health'), null)
})

test('catch-all dispatch preserves query parameters and handler method errors', async () => {
  const result = { statusCode: null, headers: {}, body: '' }
  const res = {
    set statusCode(value) { result.statusCode = value },
    get statusCode() { return result.statusCode },
    setHeader(name, value) { result.headers[name] = value },
    end(body) { result.body = body },
  }

  await dispatchApiRequest({ method: 'GET', url: '/api/auth/login?from=test', headers: {}, query: { from: 'test' } }, res)
  assert.equal(result.statusCode, 405)
  assert.deepEqual(JSON.parse(result.body), { error: 'Method not allowed.' })
  assert.equal(result.headers.Allow, 'POST')

  result.statusCode = null
  result.body = ''
  await dispatchApiRequest({ method: 'GET', url: '/api/not-a-route', headers: {} }, res)
  assert.equal(result.statusCode, 404)
  assert.deepEqual(JSON.parse(result.body), { error: 'API route not found.' })
})

test('authentication and protected routes retain their unauthenticated responses', async () => {
  const result = { statusCode: null, headers: {}, body: '' }
  const res = {
    set statusCode(value) { result.statusCode = value },
    get statusCode() { return result.statusCode },
    setHeader(name, value) { result.headers[name] = value },
    end(body) { result.body = body },
  }

  await dispatchApiRequest({ method: 'GET', url: '/api/auth/me', headers: {} }, res)
  assert.equal(result.statusCode, 200)
  assert.deepEqual(JSON.parse(result.body), { user: null })

  result.statusCode = null
  result.body = ''
  await dispatchApiRequest({ method: 'GET', url: '/api/sessions', headers: {} }, res)
  assert.equal(result.statusCode, 401)
  assert.deepEqual(JSON.parse(result.body), { error: 'Please sign in to continue.' })
})
