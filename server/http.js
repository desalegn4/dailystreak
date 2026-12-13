export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function sendJson(res, status, value) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(value))
}

export function allowMethod(req, res, allowed) {
  if (allowed.includes(req.method)) return true
  res.setHeader('Allow', allowed.join(', '))
  sendJson(res, 405, { error: 'Method not allowed.' })
  return false
}

export async function readJson(req, maxBytes = 16_384) {
  if (req.body && typeof req.body === 'object') {
    if (JSON.stringify(req.body).length > maxBytes) throw new ApiError(413, 'Request body is too large.')
    return req.body
  }
  if (typeof req.body === 'string') {
    if (req.body.length > maxBytes) throw new ApiError(413, 'Request body is too large.')
    try {
      return JSON.parse(req.body)
    } catch {
      throw new ApiError(400, 'Request body must be valid JSON.')
    }
  }

  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > maxBytes) throw new ApiError(413, 'Request body is too large.')
  }
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    throw new ApiError(400, 'Request body must be valid JSON.')
  }
}

export function assertSameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return

  let originHost
  try {
    originHost = new URL(origin).host
  } catch {
    throw new ApiError(403, 'Request origin is not allowed.')
  }

  const requestHost = req.headers['x-forwarded-host'] || req.headers.host
  if (originHost !== requestHost) throw new ApiError(403, 'Request origin is not allowed.')
}

export function handleApiError(res, error) {
  const status = error instanceof ApiError ? error.status : 500
  if (status >= 500) console.error('API request failed:', error)
  sendJson(res, status, {
    error: status === 500 ? 'Something went wrong. Please try again.' : error.message,
  })
}
