import { Admin } from '../models/Admin.js'
import { User } from '../models/User.js'
import { env } from '../config/env.js'
import { ApiError } from '../middleware/error.js'
import { cleanString, lowerEmail } from '../utils/input.js'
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

async function accountById(id, role) {
  const Model = role === 'admin' ? Admin : User
  return Model.findById(id)
}

async function findAccount(identifier) {
  const value = cleanString(identifier, 254)
  const query = {
    $or: [{ username: value.toLowerCase() }, { email: lowerEmail(value) }],
  }
  const admin = await Admin.findOne(query).select('+password')
  if (admin) return { account: admin, role: 'admin' }

  const user = await User.findOne(query).select('+password')
  if (user) return { account: user, role: 'applicant' }

  return null
}

function issueSession(res, account) {
  const accessToken = signAccessToken(account)
  const refreshToken = signRefreshToken(account)
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions)
  return { accessToken, user: account.toJSON() }
}

export async function login(req, res) {
  const identifier = req.body.identifier ?? req.body.username ?? req.body.email
  const password = cleanString(req.body.password, 72)

  if (!identifier || !password) {
    throw new ApiError(400, 'Please enter your username or email and password.')
  }

  const found = await findAccount(identifier)
  if (!found || !(await found.account.comparePassword(password))) {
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
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth', sameSite: 'lax', secure: env.isProduction })
    throw new ApiError(401, 'Your session expired. Please sign in again.')
  }

  const account = await accountById(payload.sub, payload.role)
  if (!account) throw new ApiError(401, 'Account not found. Please sign in again.')

  res.json(issueSession(res, account))
}

export async function logout(req, res) {
  res.clearCookie(REFRESH_COOKIE, {
    path: '/api/auth',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
  })
  res.json({ ok: true })
}

export async function me(req, res) {
  const account = await accountById(req.auth.id, req.auth.role)
  if (!account) throw new ApiError(401, 'Account not found. Please sign in again.')
  res.json({ user: account.toJSON() })
}

export { REFRESH_COOKIE }
