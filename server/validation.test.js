import test from 'node:test'
import assert from 'node:assert/strict'
import { ApiError } from './http.js'
import { validateChallenge } from './validation.js'

test('challenge edits reuse the create payload validation', () => {
  assert.deepEqual(validateChallenge({
    title: '  Read daily  ',
    detail: '  Ten pages  ',
    category: 'Reading',
    durationDays: 30,
  }), {
    title: 'Read daily',
    detail: 'Ten pages',
    category: 'Reading',
    durationDays: 30,
  })
})

test('challenge edits reject unsupported categories and out-of-range durations', () => {
  assert.throws(
    () => validateChallenge({ title: 'Study', category: 'Other', durationDays: 30 }),
    (error) => error instanceof ApiError && error.status === 400,
  )
  assert.throws(
    () => validateChallenge({ title: 'Study', category: 'Reading', durationDays: 366 }),
    (error) => error instanceof ApiError && error.status === 400,
  )
})
