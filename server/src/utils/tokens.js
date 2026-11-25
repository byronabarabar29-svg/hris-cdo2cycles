import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

const options = {
  issuer: 'cdo2cycles-hr-portal',
  audience: 'cdo2cycles-client',
}

function payloadOf(user) {
  return {
    sub: String(user._id || user.id),
    role: user.role || 'applicant',
  }
}

export function signAccessToken(user) {
  return jwt.sign(payloadOf(user), env.jwt.accessSecret, {
    ...options,
    expiresIn: env.jwt.accessTtl,
  })
}

// `tv` (token version) lets the server revoke refresh tokens: it is bumped when
// a staff password changes or an account is disabled.
export function signRefreshToken(user) {
  return jwt.sign({ ...payloadOf(user), tv: user.tokenVersion || 0 }, env.jwt.refreshSecret, {
    ...options,
    expiresIn: env.jwt.refreshTtl,
  })
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwt.accessSecret, options)
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.jwt.refreshSecret, options)
}

export function parseDuration(value) {
  const match = /^(\d+)([smhd])$/i.exec(String(value || ''))
  if (!match) return 7 * 24 * 60 * 60 * 1000
  const amount = Number(match[1])
  const unit = match[2].toLowerCase()
  const factors = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }
  return amount * factors[unit]
}
