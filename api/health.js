import { getDb } from '../server/db.js'
import { getSupabaseConfig } from '../server/supabase.js'
import { allowMethod, handleApiError, sendJson } from '../server/http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return
  try {
    const sql = getDb()
    await sql`SELECT 1`
    getSupabaseConfig()
    sendJson(res, 200, { ok: true })
  } catch (error) {
    handleApiError(res, error)
  }
}
