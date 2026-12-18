import { dispatchApiRequest } from '../server/api-router.js'

export default async function handler(req, res) {
  const url = new URL(req.url || '/', 'http://localhost')
  const queryRoute = url.searchParams.get('__route')
  const frameworkRoute = req.query?.__route
  const nestedPath = queryRoute ?? (
    Array.isArray(frameworkRoute) ? frameworkRoute.join('/') : frameworkRoute
  )

  if (typeof nestedPath === 'string') {
    const normalizedPath = nestedPath.replace(/^\/+|\/+$/g, '')
    url.pathname = normalizedPath ? `/api/${normalizedPath}` : '/api'
    url.searchParams.delete('__route')
    req.url = `${url.pathname}${url.search}`
  }

  if (req.query && Object.prototype.hasOwnProperty.call(req.query, '__route')) {
    const query = { ...req.query }
    delete query.__route
    req.query = query
  }

  await dispatchApiRequest(req, res)
}
