import { dispatchApiRequest } from './api-router.js'

export function createFamilyHandler(prefix) {
  return async function familyHandler(req, res) {
    const url = new URL(req.url, 'http://localhost')
    const nestedPath = url.searchParams.get('__route')

    if (nestedPath !== null) {
      url.searchParams.delete('__route')
      req.url = `/api/${prefix}${nestedPath ? `/${nestedPath}` : ''}${url.search}`
    }

    if (req.query && Object.prototype.hasOwnProperty.call(req.query, '__route')) {
      const query = { ...req.query }
      delete query.__route
      req.query = query
    }

    await dispatchApiRequest(req, res)
  }
}
