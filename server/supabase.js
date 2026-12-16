import { ApiError } from './http.js'

export function getSupabaseAuthConfig() {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, '')
  const anonKey = process.env.SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new ApiError(503, 'Supabase Authentication is not configured. Add SUPABASE_URL and SUPABASE_ANON_KEY.')
  }
  return { url, anonKey }
}

export function getSupabaseStorageConfig() {
  const { url } = getSupabaseAuthConfig()
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceRoleKey) {
    throw new ApiError(503, 'Supabase Storage is not configured. Add SUPABASE_SERVICE_ROLE_KEY.')
  }
  return { url, serviceRoleKey }
}

export async function supabaseAuth(path, { method = 'GET', token, body } = {}) {
  const { url, anonKey } = getSupabaseAuthConfig()
  let response
  try {
    response = await fetch(`${url}${path}`, {
      method,
      headers: {
        apikey: anonKey,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(503, 'Could not reach Supabase Authentication. Check the service URL and connection.')
  }

  let payload = {}
  if (response.status !== 204) {
    try {
      payload = await response.json()
    } catch {
      throw new ApiError(503, 'Supabase Authentication returned an invalid response.')
    }
  }
  if (!response.ok) {
    const message = payload.msg || payload.message || payload.error_description
    throw new ApiError(response.status < 500 ? response.status : 503, message || 'Supabase Authentication could not complete the request.')
  }
  return payload
}

export async function uploadSessionPhoto({ userId, sessionId, data }) {
  const { url, serviceRoleKey } = getSupabaseStorageConfig()
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(data)
  if (!match) throw new ApiError(400, 'Choose a JPEG, PNG, or WebP image for the highlight.')

  const bytes = Buffer.from(match[2], 'base64')
  if (!bytes.length || bytes.length > 2 * 1024 * 1024) {
    throw new ApiError(400, 'Choose an image smaller than 2 MB.')
  }

  const extension = match[1] === 'image/jpeg' ? 'jpg' : match[1].slice(6)
  const path = `${userId}/${sessionId}.${extension}`
  let response
  try {
    response = await fetch(`${url}/storage/v1/object/session-highlights/${path}`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': match[1],
        'x-upsert': 'true',
      },
      body: bytes,
    })
  } catch {
    throw new ApiError(503, 'Could not reach Supabase Storage. Try uploading the photo again.')
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    if (response.status === 409) throw new ApiError(409, 'This session already has a photo highlight.')
    throw new ApiError(503, error.message || 'Supabase Storage could not save this photo.')
  }
  return {
    path,
    url: `${url}/storage/v1/object/public/session-highlights/${path}`,
  }
}


export async function uploadProfileAvatar({ userId, data }) {
  const { url, serviceRoleKey } = getSupabaseStorageConfig()
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(data)
  if (!match) throw new ApiError(400, 'Choose a JPEG, PNG, or WebP profile picture.')
  const bytes = Buffer.from(match[2], 'base64')
  if (!bytes.length || bytes.length > 2 * 1024 * 1024) {
    throw new ApiError(400, 'Choose a profile picture smaller than 2 MB.')
  }
  const extension = match[1] === 'image/jpeg' ? 'jpg' : match[1].slice(6)
  const path = \`\${userId}/profile-avatar.\${extension}\`
  let response
  try {
    response = await fetch(\`\${url}/storage/v1/object/session-highlights/\${path}\`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: \`Bearer \${serviceRoleKey}\`,
        'Content-Type': match[1],
        'x-upsert': 'true',
      },
      body: bytes,
    })
  } catch {
    throw new ApiError(503, 'Could not reach Supabase Storage. Try uploading the profile picture again.')
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new ApiError(503, error.message || 'Supabase Storage could not save this profile picture.')
  }
  return \`\${url}/storage/v1/object/public/session-highlights/\${path}\`
}
