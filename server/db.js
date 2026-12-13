import { neon } from '@neondatabase/serverless'
import { ApiError } from './http.js'

let client

export function getDb() {
  if (!process.env.DATABASE_URL) {
    throw new ApiError(503, 'The Neon database is not configured for this deployment.')
  }
  client ||= neon(process.env.DATABASE_URL)
  return client
}
