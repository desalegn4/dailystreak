import { accountProfile, setAuthCookies, syncAuthUser } from '../../server/auth.js'
import { supabaseAuth } from '../../server/supabase.js'
import { allowMethod, assertSameOrigin, handleApiError, readJson, sendJson } from '../../server/http.js'
import { validateLogin } from '../../server/validation.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['POST'])) return

  try {
    assertSameOrigin(req)
    const { email, password } = validateLogin(await readJson(req))
    const session = await supabaseAuth('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email, password },
    })
    const user = await syncAuthUser(session.user)
    setAuthCookies(res, session)
    sendJson(res, 200, { user: accountProfile(user) })
  } catch (error) {
    handleApiError(res, error)
  }
}
