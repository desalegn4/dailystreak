import { getDb } from '../db.js'
import { getSupabaseAuthConfig } from '../supabase.js'
import { allowMethod, handleApiError, sendJson } from '../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return
  try {
    const sql = getDb()
    await sql`SELECT 1`
    getSupabaseAuthConfig()
    sendJson(res, 200, { ok: true })
  } catch (error) {
    handleApiError(res, error)
  }
}
