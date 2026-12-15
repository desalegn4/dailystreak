import assert from 'node:assert/strict'
import test from 'node:test'
import { apiRequest } from './api.js'

test('rejects successful HTML responses instead of treating them as a ready API', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => { globalThis.fetch = originalFetch })
  globalThis.fetch = async () => new Response('<!doctype html><html></html>', {
    status: 200,
    headers: { 'Content-Type': 'text/html' },
  })

  await assert.rejects(apiRequest('/api/health'), /non-JSON response/)
})

test('explains missing API routes instead of showing a generic deployment message', async (context) => {
  const originalFetch = globalThis.fetch
  context.after(() => { globalThis.fetch = originalFetch })
  globalThis.fetch = async () => new Response('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/html' },
  })

  await assert.rejects(apiRequest('/api/sessions/test-id'), /API route \/api\/sessions\/test-id was not found \(404\)/)
})
