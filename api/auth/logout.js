import { clearSessionCookie, revokeSession } from '../../server/auth.js'
import { allowMethod, assertSameOrigin, handleApiError, sendJson } from '../../server/http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return
  try {
    assertSameOrigin(req)
    await revokeSession(req)
    clearSessionCookie(res)
    sendJson(res, 200, { ok: true })
  } catch (error) {
    handleApiError(res, error)
  }
}
