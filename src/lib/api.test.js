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

  await assert.rejects(apiRequest('/api/health'), /backend is not available/)
})
