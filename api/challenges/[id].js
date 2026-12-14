import { dispatchApiRequest } from '../../server/api-router.js'

export default async function handler(req, res) {
  await dispatchApiRequest(req, res)
}
