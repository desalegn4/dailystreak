import { requireUser } from '../auth.js'
import { allowMethod, handleApiError, sendJson } from '../http.js'
import { getProfileData } from '../services/profile-data.js'

export default async function handler(req, res) {
  if (!allowMethod(req, res, ['GET'])) return
  try {
    const user = await requireUser(req, res)
    const result = await getProfileData(req, user)
    sendJson(res, result.status, result.body)
  } catch (error) {
    handleApiError(res, error)
  }
}
