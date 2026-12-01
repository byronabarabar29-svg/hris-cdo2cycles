import crypto from 'node:crypto'

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const EMAIL_CHANGE_TTL_MS = 24 * 60 * 60 * 1000
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000

/** SHA-256 of a token. Only this hash is stored, so a database leak can't be replayed. */
export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex')
}

/** 256-bit random, URL-safe, single-use token plus its stored hash. */
export function createToken() {
  const token = crypto.randomBytes(32).toString('base64url')
  return { token, hash: hashToken(token) }
}

/** Accepts only strings shaped like tokens from createToken(). */
export function cleanToken(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : ''
}

/**
 * Staff password policy. Returns an error message, or '' when the password is fine.
 * bcrypt only uses the first 72 bytes, so longer passwords are rejected instead of truncated.
 */
export function passwordProblem(password) {
  if (typeof password !== 'string') return 'Enter a password.'
  if (password.length < 10) return 'Password must be at least 10 characters.'
  if (Buffer.byteLength(password, 'utf8') > 72) return 'Password is too long (72 bytes maximum).'
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one letter and one number.'
  }
  return ''
}
