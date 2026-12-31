import { randomBytes, createHash } from 'node:crypto'
import { getSupabaseAuthConfig } from '../../supabase.js'
import { allowMethod, handleApiError, ApiError } from '../../http.js'

export function appUrl() {
  const url = new URL(process.env.APP_URL || 'https://dailystreak-rate.vercel.app')
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw new ApiError(503, 'Invalid application URL.')
  return url.origin
}

export function verifierCookie(value, age) {
  return `dailystreak_oauth_verifier=${value}; HttpOnly; SameSite=Lax; Path=/api/auth; Max-Age=${age}${appUrl().startsWith('https:') ? '; Secure' : ''}`
}

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return
  try {
    const { url } = getSupabaseAuthConfig()
    const verifier = randomBytes(32).toString('base64url')
    const challenge = createHash('sha256').update(verifier).digest('base64url')
    const target = new URL(url + '/auth/v1/authorize')
    target.searchParams.set('provider', 'google')
    target.searchParams.set('redirect_to', appUrl() + '/api/auth/callback')
    target.searchParams.set('code_challenge', challenge)
    target.searchParams.set('code_challenge_method', 's256')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Set-Cookie', verifierCookie(verifier, 600))
    res.statusCode = 302
    res.setHeader('Location', target.toString())
    res.end()
  } catch (error) { handleApiError(res, error) }
}
