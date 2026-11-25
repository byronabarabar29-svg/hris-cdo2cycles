import { ApiError } from './error.js'
import { verifyAccessToken } from '../utils/tokens.js'

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''

  if (!token) return next(new ApiError(401, 'Please sign in to continue.'))

  try {
    const payload = verifyAccessToken(token)
    req.auth = { id: payload.sub, role: payload.role }
    return next()
  } catch {
    return next(new ApiError(401, 'Your session expired. Please sign in again.'))
  }
}

/** Attaches the account when a token is present; public routes still work for guests. */
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''

  if (!token) return next()

  try {
    const payload = verifyAccessToken(token)
    req.auth = { id: payload.sub, role: payload.role }
    return next()
  } catch {
    // Let the client refresh its token instead of silently applying as a guest.
    return next(new ApiError(401, 'Your session expired. Please sign in again.'))
  }
}

export function requireAdmin(req, res, next) {
  if (req.auth?.role !== 'admin') {
    return next(new ApiError(403, 'This action requires an HR account.'))
  }
  return next()
}
