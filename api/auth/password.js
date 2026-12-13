import { getAccessToken, requireUser } from '../../server/auth.js'
import { supabaseAuth } from '../../server/supabase.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson } from '../../server/http.js'
import { validateNewPassword } from '../../server/validation.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return

  try {
    assertSameOrigin(req)
    await requireUser(req, res)
    const password = validateNewPassword(await readJson(req))
    await supabaseAuth('/auth/v1/user', {
      method: 'PUT',
      token: getAccessToken(req),
      body: { password },
    })
    sendJson(res, 200, { ok: true })
  } catch (error) {
    handleApiError(res, error)
  }
}
