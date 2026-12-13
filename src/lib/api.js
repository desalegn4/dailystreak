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
  try {
    payload = await response.json()
  } catch {
    throw new Error('The backend is not available on this deployment yet.')
  }

  if (!response.ok) throw new Error(payload.error || 'The request could not be completed.')
  return payload
}
