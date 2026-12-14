import { accountProfile, currentUser } from '../../auth.js'
import { allowMethod, handleApiError, sendJson } from '../../http.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return
  try {
    const user = await currentUser(req, res)
    sendJson(res, 200, { user: user ? accountProfile(user) : null })
  } catch (error) {
    handleApiError(res, error)
  }
}
