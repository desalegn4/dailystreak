import test from 'node:test'
import assert from 'node:assert/strict'
import { getSupabaseAuthConfig, getSupabaseStorageConfig, supabaseAuth } from './supabase.js'

function withSupabaseConfig(run) {
  const previous = {
    url: process.env.SUPABASE_URL,
    anon: process.env.SUPABASE_ANON_KEY,
    serviceRole: process.env.SUPABASE_SERVICE_ROLE_KEY,
  }
  process.env.SUPABASE_URL = 'https://project.supabase.co'
  process.env.SUPABASE_ANON_KEY = 'test-anon-key'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'
  return Promise.resolve()
    .then(run)
    .finally(() => {
      if (previous.url === undefined) delete process.env.SUPABASE_URL
      else process.env.SUPABASE_URL = previous.url
      if (previous.anon === undefined) delete process.env.SUPABASE_ANON_KEY
      else process.env.SUPABASE_ANON_KEY = previous.anon
      if (previous.serviceRole === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY
      else process.env.SUPABASE_SERVICE_ROLE_KEY = previous.serviceRole
    })
}

test('Supabase logout accepts a successful no-content response', async () => {
  const originalFetch = globalThis.fetch
  await withSupabaseConfig(async () => {
    let request
    globalThis.fetch = async (url, options) => {
      request = { url, options }
      return { status: 204, ok: true }
    }

    assert.deepEqual(await supabaseAuth('/auth/v1/logout', { method: 'POST', token: 'access-token' }), {})
    assert.equal(request.url, 'https://project.supabase.co/auth/v1/logout')
    assert.equal(request.options.headers.Authorization, 'Bearer access-token')
  }).finally(() => {
    globalThis.fetch = originalFetch
  })
})

test('Supabase authentication errors preserve client error status', async () => {
  const originalFetch = globalThis.fetch
  await withSupabaseConfig(async () => {
    globalThis.fetch = async () => ({
      status: 400,
      ok: false,
      json: async () => ({ msg: 'Invalid login credentials' }),
    })

    await assert.rejects(
      supabaseAuth('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: 'user@example.com', password: 'bad-password' } }),
      (error) => error.status === 400 && error.message === 'Invalid login credentials',
    )
  }).finally(() => {
    globalThis.fetch = originalFetch
  })
})


test('Supabase Auth configuration does not require the Storage service-role key', async () => {
  await withSupabaseConfig(async () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY

    assert.deepEqual(getSupabaseAuthConfig(), {
      url: 'https://project.supabase.co',
      anonKey: 'test-anon-key',
    })
    assert.throws(getSupabaseStorageConfig, /SUPABASE_SERVICE_ROLE_KEY/)
  })
})
