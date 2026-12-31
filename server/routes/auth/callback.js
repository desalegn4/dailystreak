import { getCookie, setAuthCookies, syncAuthUser } from '../../auth.js'
import { supabaseAuth } from '../../supabase.js'
import { allowMethod } from '../../http.js'
import { appUrl, verifierCookie } from './google.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return
  const origin = appUrl()
  const url = new URL(req.url, origin)
  const code = url.searchParams.get('code')
  const verifier = getCookie(req, 'dailystreak_oauth_verifier')
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (!code || !verifier || url.searchParams.has('error')) throw new Error('Sign-in cancelled or expired.')
    const session = await supabaseAuth('/auth/v1/token?grant_type=pkce', {
      method: 'POST', body: { auth_code: code, code_verifier: verifier },
    })
    if (!session.access_token || !session.refresh_token || !session.user) throw new Error('Invalid session.')
    await syncAuthUser(session.user)
    setAuthCookies(res, session)
    res.setHeader('Set-Cookie', [...res.getHeader('Set-Cookie'), verifierCookie('', 0)])
    res.statusCode = 302
    res.setHeader('Location', origin + '/')
    res.end()
  } catch {
    res.setHeader('Set-Cookie', verifierCookie('', 0))
    res.statusCode = 302
    res.setHeader('Location', origin + '/?auth=failed')
    res.end()
  }
}
