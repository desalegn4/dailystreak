import { dispatchApiRequest } from './api-router.js'

export function createFamilyHandler(prefix) {
  return async function familyHandler(req, res) {
    const url = new URL(req.url, 'http://localhost')

    // Vercel may expose rewrite parameters on req.query even when they are
    // absent from req.url. Read both sources before removing the internal key.
    const queryRoute = url.searchParams.get('__route')
    const frameworkRoute = req.query?.__route
    const nestedPath = queryRoute ?? (
      Array.isArray(frameworkRoute) ? frameworkRoute[0] : frameworkRoute
    )

    if (nestedPath !== undefined && nestedPath !== null) {
      url.searchParams.delete('__route')
      url.pathname = `/api/${prefix}${nestedPath ? `/${String(nestedPath).replace(/^\\/+|\\/+$/g, '')}` : ''}`
      req.url = `${url.pathname}${url.search}`
    }

    if (req.query && Object.prototype.hasOwnProperty.call(req.query, '__route')) {
      const query = { ...req.query }
      delete query.__route
      req.query = query
    }

    await dispatchApiRequest(req, res)
  }
}
