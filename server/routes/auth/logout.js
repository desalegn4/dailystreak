import { clearAuthCookies, revokeSession } from '../../auth.js'
import { allowMethod, assertSameOrigin, handleApiError, sendJson } from '../../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return
  try {
    assertSameOrigin(req)
    await revokeSession(req)
    clearAuthCookies(res)
    sendJson(res, 200, { ok: true })
  } catch (error) {
    handleApiError(res, error)
  }
}
