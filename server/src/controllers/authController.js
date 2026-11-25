import { Admin } from '../models/Admin.js'
import { User } from '../models/User.js'
import { env } from '../config/env.js'
import { isStaffRole } from '../config/roles.js'
import { isReservedEmail, RESERVED_EMAIL_MESSAGE } from '../config/reservedEmails.js'
import { ApiError } from '../middleware/error.js'
import { cleanString, lowerEmail } from '../utils/input.js'
import { cleanToken, hashToken, passwordProblem } from '../utils/secureToken.js'
import { sendEmailChangedNotice } from '../utils/mailer.js'
import {
  parseDuration,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js'

const REFRESH_COOKIE = 'cdo2cycles.refreshToken'
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProduction,
  path: '/api/auth',
  maxAge: parseDuration(env.jwt.refreshTtl),
}

export const SUFFIXES = ['', 'Jr.', 'Sr.', 'II', 'III', 'IV', 'V']

async function accountById(id, role) {
  const Model = isStaffRole(role) ? Admin : User
  return Model.findById(id)
}

async function findAccount(identifier) {
  const value = cleanString(identifier, 254)
  if (!value) return null
  const query = {
    $or: [{ username: value.toLowerCase() }, { email: lowerEmail(value) }],
  }
  const admin = await Admin.findOne(query).select('+password')
  if (admin) return { account: admin, staff: true }

  const user = await User.findOne(query).select('+password')
  if (user) return { account: user, staff: false }

  return null
}

export function issueSession(res, account) {
  const accessToken = signAccessToken(account)
  const refreshToken = signRefreshToken(account)
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions)
  return { accessToken, user: account.toJSON() }
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, {
    path: '/api/auth',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
  })
}

/** Name fields shared by the invite, accept-invite and "my profile" forms. */
export function cleanNameFields(body, { required = true } = {}) {
  const fields = {
    firstName: cleanString(body.firstName, 80),
    middleName: cleanString(body.middleName, 80),
    lastName: cleanString(body.lastName, 80),
    suffix: cleanString(body.suffix, 10),
  }
  if (required && (!fields.firstName || !fields.lastName)) {
    throw new ApiError(400, 'Please enter your first and last name.')
  }
  if (!SUFFIXES.includes(fields.suffix)) throw new ApiError(400, 'Choose a suffix from the list.')
  return fields
}

export async function login(req, res) {
  const identifier = req.body.identifier ?? req.body.username ?? req.body.email
  const password = typeof req.body.password === 'string' ? req.body.password.slice(0, 200) : ''

  if (!identifier || !password) {
    throw new ApiError(400, 'Please enter your username or email and password.')
  }

  const found = await findAccount(identifier)
  if (!found || !(await found.account.comparePassword(password))) {
    throw new ApiError(401, 'Incorrect username or password.')
  }
  if (found.staff && found.account.status === 'disabled') {
    throw new ApiError(403, 'This account has been disabled. Contact your RST Admin.')
  }
  if (found.staff && found.account.status !== 'active') {
    throw new ApiError(401, 'Incorrect username or password.')
  }

  res.json(issueSession(res, found.account))
}

export async function register(req, res) {
  const { firstName, lastName, username, email, password, phone, position, consent } = req.body

  if (!firstName || !lastName || !username || !email || !password) {
    throw new ApiError(400, 'Please complete all required fields.')
  }
  if (String(password).length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters.')
  }
  if (isReservedEmail(email)) throw new ApiError(400, RESERVED_EMAIL_MESSAGE)
  if (consent !== true && consent !== 'yes' && consent !== 'true' && consent !== 'on') {
    throw new ApiError(400, 'Please agree to the privacy notice before signing up.')
  }

  const user = await User.create({
    firstName: cleanString(firstName, 80),
    lastName: cleanString(lastName, 80),
    username: cleanString(username, 40).toLowerCase(),
    email: lowerEmail(email),
    phone: cleanString(phone, 24),
    position: cleanString(position, 120),
    password: String(password),
    consentGivenAt: new Date(),
  })

  res.status(201).json(issueSession(res, user))
}

export async function refresh(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE]
  if (!token) throw new ApiError(401, 'No refresh token found.')

  let payload
  try {
    payload = verifyRefreshToken(token)
  } catch {
    clearRefreshCookie(res)
    throw new ApiError(401, 'Your session expired. Please sign in again.')
  }

  const account = await accountById(payload.sub, payload.role)
  const revoked =
    !account ||
    (payload.tv ?? 0) !== (account.tokenVersion || 0) ||
    (isStaffRole(payload.role) && account.status !== 'active')
  if (revoked) {
    clearRefreshCookie(res)
    throw new ApiError(401, 'Your session ended. Please sign in again.')
  }

  res.json(issueSession(res, account))
}

export async function logout(req, res) {
  clearRefreshCookie(res)
  res.json({ ok: true })
}

export async function me(req, res) {
  const account = await accountById(req.auth.id, req.auth.role)
  if (!account) throw new ApiError(401, 'Account not found. Please sign in again.')
  res.json({ user: account.toJSON() })
}

// ---------------------------------------------------------------------------
// Staff invitations (public: the token is the credential)

async function findInvite(rawToken) {
  const token = cleanToken(rawToken)
  if (!token) throw new ApiError(410, 'This invitation link is invalid or has expired.')
  const admin = await Admin.findOne({ status: 'invited', 'invite.tokenHash': hashToken(token) }).select(
    '+invite'
  )
  if (!admin || !admin.invite?.expiresAt || admin.invite.expiresAt < new Date()) {
    throw new ApiError(410, 'This invitation link is invalid or has expired. Ask for a new one.')
  }
  return admin
}

export async function getInvite(req, res) {
  const admin = await findInvite(req.params.token)
  res.json({
    email: admin.email,
    role: admin.role,
    firstName: admin.firstName,
    middleName: admin.middleName,
    lastName: admin.lastName,
    suffix: admin.suffix,
  })
}

export async function acceptInvite(req, res) {
  const admin = await findInvite(req.body.token)
  const names = cleanNameFields(req.body)

  const { password, confirmPassword } = req.body
  const problem = passwordProblem(password)
  if (problem) throw new ApiError(400, problem)
  if (password !== confirmPassword) throw new ApiError(400, 'Passwords do not match.')

  Object.assign(admin, names)
  admin.password = password
  admin.status = 'active'
  admin.invite = undefined
  admin.passwordChangedAt = new Date()
  await admin.save()

  res.status(201).json(issueSession(res, admin))
}

// ---------------------------------------------------------------------------
// Email change confirmation (public: the token is the credential)

export async function confirmEmail(req, res) {
  const token = cleanToken(req.body.token)
  const admin = token
    ? await Admin.findOne({ 'emailChange.tokenHash': hashToken(token) }).select(
        '+emailChange +pendingEmail'
      )
    : null
  const expiresAt = admin?.emailChange?.expiresAt
  if (!admin || !admin.pendingEmail || !expiresAt || expiresAt < new Date()) {
    throw new ApiError(410, 'This confirmation link is invalid or has expired.')
  }

  const oldEmail = admin.email
  admin.email = admin.pendingEmail
  admin.pendingEmail = undefined
  admin.emailChange = undefined
  admin.tokenVersion = (admin.tokenVersion || 0) + 1
  await admin.save()

  await sendEmailChangedNotice({ to: oldEmail, firstName: admin.firstName, newEmail: admin.email }).catch(
    () => {} // the change already happened; a failed notice must not undo it
  )
  clearRefreshCookie(res)
  res.json({ ok: true, email: admin.email })
}

export { REFRESH_COOKIE }
