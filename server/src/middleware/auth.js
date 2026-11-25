import { ApiError } from './error.js'
import { verifyAccessToken } from '../utils/tokens.js'
import { isStaffRole } from '../config/roles.js'
import { Admin } from '../models/Admin.js'

function bearer(req) {
  const header = req.headers.authorization || ''
  return header.startsWith('Bearer ') ? header.slice(7).trim() : ''
}

/**
 * Staff tokens are re-checked against the database so a disabled or demoted
 * account loses access at once, not when its 15-minute access token expires.
 */
async function verifyStaff(req) {
  const staff = await Admin.findById(req.auth.id).select('role status createdAt').lean()
  if (!staff || staff.status !== 'active') {
    throw new ApiError(401, 'Your account is not active. Please sign in again.')
  }
  req.auth.role = staff.role
  req.auth.createdAt = staff.createdAt // seniority for same-role management
  req.auth.verified = true
}

export async function requireAuth(req, res, next) {
  const token = bearer(req)
  if (!token) return next(new ApiError(401, 'Please sign in to continue.'))

  try {
    const payload = verifyAccessToken(token)
    req.auth = { id: payload.sub, role: payload.role }
  } catch {
    return next(new ApiError(401, 'Your session expired. Please sign in again.'))
  }
  try {
    if (isStaffRole(req.auth.role)) await verifyStaff(req)
    return next()
  } catch (error) {
    return next(error)
  }
}

/** Attaches the account when a token is present; public routes still work for guests. */
export async function optionalAuth(req, res, next) {
  const token = bearer(req)
  if (!token) return next()

  try {
    const payload = verifyAccessToken(token)
    req.auth = { id: payload.sub, role: payload.role }
  } catch {
    // Let the client refresh its token instead of silently applying as a guest.
    return next(new ApiError(401, 'Your session expired. Please sign in again.'))
  }
  try {
    if (isStaffRole(req.auth.role)) await verifyStaff(req)
    return next()
  } catch (error) {
    return next(error)
  }
}

/** Any active HR staff account: Sudo, RST Admin or RST Staff. Use after requireAuth. */
export async function requireStaff(req, res, next) {
  if (!isStaffRole(req.auth?.role)) {
    return next(new ApiError(403, 'This action requires an HR account.'))
  }
  try {
    if (!req.auth.verified) await verifyStaff(req)
    return next()
  } catch (error) {
    return next(error)
  }
}

/** @deprecated use requireStaff */
export const requireAdmin = requireStaff

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.auth?.role)) {
      return next(new ApiError(403, 'Your role does not allow this action.'))
    }
    return next()
  }
}
