export async function apiRequest(path, { method = 'GET', body } = {}) {
  let response
  try {
    response = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error('Could not reach the DailyStreak backend. Check your connection and try again.')
  }

  let payload = {}
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.toLowerCase().includes('application/json')) {
    if (response.status === 404) {
      throw new Error(`API route ${path} was not found (404). Check the deployed API router.`)
    }
    throw new Error(`The backend returned a non-JSON response (HTTP ${response.status}).`)
  }
  try {
    payload = await response.json()
  } catch {
    throw new Error(`The backend returned invalid JSON (HTTP ${response.status}).`)
  }

  if (!response.ok) throw new Error(payload.error || 'The request could not be completed.')
  return payload
}
