import mongoose from 'mongoose'
import { Admin } from '../models/Admin.js'
import { User } from '../models/User.js'
import { ApiError } from '../middleware/error.js'
import { RANK, ROLE_LABELS, STAFF_ROLES, assignableRoles, canManage, createdTime } from '../config/roles.js'
import { cleanString, isValidEmail, lowerEmail, pagination } from '../utils/input.js'
import {
  EMAIL_CHANGE_TTL_MS,
  INVITE_TTL_MS,
  createToken,
  passwordProblem,
} from '../utils/secureToken.js'
import {
  sendEmailChangeConfirm,
  sendPasswordChangedNotice,
  sendStaffInvite,
} from '../utils/mailer.js'
import { cleanNameFields, issueSession } from './authController.js'

// ---------------------------------------------------------------------------
// helpers

async function loadTarget(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(404, 'HR account not found.')
  const target = await Admin.findById(id)
  if (!target) throw new ApiError(404, 'HR account not found.')
  return target
}

function assertCanManage(req, target) {
  if (String(target._id) === String(req.auth.id)) {
    throw new ApiError(403, 'You cannot change your own role or status.')
  }
  if (!canManage(req.auth, target)) {
    throw new ApiError(
      403,
      target.role === req.auth.role
        ? `Only a more senior ${ROLE_LABELS[target.role]} can manage this account.`
        : 'You can only manage staff at or below your own role.'
    )
  }
}

/** 'YYYY-MM-DD' -> Date, '' or null -> null (clears), undefined -> undefined (no change). */
function parseDateInput(value, label) {
  if (value === undefined) return undefined
  if (value === '' || value === null) return null
  const text = cleanString(value, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(text))) {
    throw new ApiError(400, `Enter a valid ${label}.`)
  }
  return new Date(`${text}T00:00:00.000Z`)
}

// Pending email changes are not counted: another staff member could otherwise
// block an address forever. The unique index still rejects a clash at confirm time.
async function emailInUse(email, exceptId) {
  const [admin, user] = await Promise.all([
    Admin.exists({ email, _id: { $ne: exceptId } }),
    User.exists({ email }),
  ])
  return Boolean(admin || user)
}

/** Username from the email's local part, made unique with a number when needed. */
async function uniqueUsername(email) {
  let base = email.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 34)
  if (base.length < 3) base = `staff${base}`
  for (let n = 0; n < 50; n += 1) {
    const candidate = n === 0 ? base : `${base}${n + 1}`
    const taken = await Promise.all([
      Admin.exists({ username: candidate }),
      User.exists({ username: candidate }),
    ])
    if (!taken.some(Boolean)) return candidate
  }
  throw new ApiError(409, 'Could not create a username for this email. Try another email.')
}

async function inviterName(id) {
  const inviter = await Admin.findById(id).select('firstName lastName')
  return inviter ? `${inviter.firstName} ${inviter.lastName}` : 'CDO 2 Cycles HR'
}

// ---------------------------------------------------------------------------
// team (all staff can view)

export async function listAdmins(req, res) {
  const { page, limit, skip } = pagination(req.query, { defaultLimit: 50 })
  const rankBranches = Object.entries(RANK).map(([role, rank]) => ({
    case: { $eq: ['$role', role] },
    then: rank,
  }))
  const [result] = await Admin.aggregate([
    {
      $facet: {
        items: [
          { $addFields: { roleRank: { $switch: { branches: rankBranches, default: 0 } } } },
          { $sort: { roleRank: -1, createdAt: 1, _id: 1 } },
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 1,
              firstName: 1,
              middleName: 1,
              lastName: 1,
              suffix: 1,
              username: 1,
              email: 1,
              role: 1,
              status: 1,
              avatar: 1,
              dateHired: 1,
              createdAt: 1,
              updatedAt: 1,
            },
          },
        ],
        total: [{ $count: 'count' }],
      },
    },
  ])
  const admins = (result?.items || []).map((admin) => Admin.hydrate(admin).toJSON())
  const total = result?.total?.[0]?.count || 0
  res.json({ items: admins, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) })
}

export async function getAdmin(req, res) {
  const admin = await loadTarget(req.params.id)
  res.json(admin.toJSON())
}

// ---------------------------------------------------------------------------
// management (Sudo / RST Admin)

export async function inviteStaff(req, res) {
  const names = cleanNameFields(req.body)
  const email = lowerEmail(req.body.email)
  const role = cleanString(req.body.role, 20)
  const dateHired = parseDateInput(req.body.dateHired, 'date hired')
  const avatar = req.body.avatar === 'female' ? 'female' : 'male'

  if (!isValidEmail(email)) throw new ApiError(400, 'Enter a valid email address.')
  if (!STAFF_ROLES.includes(role)) throw new ApiError(400, 'Choose a role.')
  if (!assignableRoles(req.auth.role).includes(role)) {
    throw new ApiError(403, 'You cannot invite someone to a role above your own.')
  }
  if (await emailInUse(email)) {
    throw new ApiError(409, 'That email already belongs to an account.')
  }

  const { token, hash } = createToken()
  const admin = await Admin.create({
    ...names,
    email,
    role,
    avatar,
    dateHired: dateHired ?? undefined,
    username: await uniqueUsername(email),
    status: 'invited',
    invite: {
      tokenHash: hash,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      invitedBy: req.auth.id,
    },
  })

  try {
    await sendStaffInvite({
      to: email,
      firstName: names.firstName,
      role,
      invitedBy: await inviterName(req.auth.id),
      token,
    })
  } catch (error) {
    await Admin.deleteOne({ _id: admin._id, status: 'invited' })
    throw error
  }

  res.status(201).json(admin.toJSON())
}

export async function resendInvite(req, res) {
  const target = await loadTarget(req.params.id)
  assertCanManage(req, target)
  if (target.status !== 'invited') throw new ApiError(400, 'This person already accepted the invitation.')

  const { token, hash } = createToken()
  target.invite = {
    tokenHash: hash,
    expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    invitedBy: req.auth.id,
  }
  await target.save()
  await sendStaffInvite({
    to: target.email,
    firstName: target.firstName,
    role: target.role,
    invitedBy: await inviterName(req.auth.id),
    token,
  })
  res.json(target.toJSON())
}

export async function revokeInvite(req, res) {
  const target = await loadTarget(req.params.id)
  assertCanManage(req, target)
  if (target.status !== 'invited') {
    throw new ApiError(400, 'Only pending invitations can be revoked. Disable the account instead.')
  }
  await Admin.deleteOne({ _id: target._id, status: 'invited' })
  res.status(204).end()
}

/** Role, status (active/disabled) and date hired. Only fields a manager may set. */
export async function updateStaff(req, res) {
  const target = await loadTarget(req.params.id)
  const { role, status } = req.body
  const dateHired = parseDateInput(req.body.dateHired, 'date hired')

  if (role !== undefined || status !== undefined) {
    assertCanManage(req, target)
  }
  if (role !== undefined) {
    if (!assignableRoles(req.auth.role).includes(role)) {
      throw new ApiError(403, 'You cannot give a role above your own.')
    }
    target.role = role
  }
  if (status !== undefined) {
    if (!['active', 'disabled'].includes(status)) throw new ApiError(400, 'Invalid status.')
    if (target.status === 'invited') throw new ApiError(400, 'Revoke the invitation instead.')
    if (status === 'disabled' && target.status !== 'disabled') {
      target.tokenVersion = (target.tokenVersion || 0) + 1
    }
    target.status = status
  }
  if (dateHired !== undefined) {
    // Sudo sets anyone's date hired (including their own); RST Admin only staff they manage.
    if (req.auth.role !== 'sudo' && !canManage(req.auth, target)) {
      throw new ApiError(403, 'You cannot set the date hired for this account.')
    }
    target.dateHired = dateHired
  }

  await target.save()
  res.json(target.toJSON())
}

// ---------------------------------------------------------------------------
// self-service (signed-in staff member)

async function loadMe(req, select = '') {
  const admin = await Admin.findById(req.auth.id).select(select)
  if (!admin) throw new ApiError(401, 'Account not found. Please sign in again.')
  return admin
}

export async function getMe(req, res) {
  const admin = await loadMe(req, '+pendingEmail')
  res.json({ ...admin.toJSON(), pendingEmail: admin.pendingEmail || '' })
}

/** Name and avatar only. Role, status, email and date hired are not editable here. */
export async function updateMe(req, res) {
  const admin = await loadMe(req)
  Object.assign(admin, cleanNameFields(req.body))
  if (req.body.avatar !== undefined) {
    if (!['male', 'female'].includes(req.body.avatar)) throw new ApiError(400, 'Choose an avatar.')
    admin.avatar = req.body.avatar
  }
  await admin.save()
  res.json(admin.toJSON())
}

export async function changeMyPassword(req, res) {
  const { currentPassword, newPassword, confirmPassword } = req.body
  const admin = await loadMe(req, '+password')

  if (typeof currentPassword !== 'string' || !(await admin.comparePassword(currentPassword))) {
    throw new ApiError(400, 'Your current password is incorrect.')
  }
  const problem = passwordProblem(newPassword)
  if (problem) throw new ApiError(400, problem)
  if (newPassword !== confirmPassword) throw new ApiError(400, 'Passwords do not match.')
  if (newPassword === currentPassword) {
    throw new ApiError(400, 'Choose a password different from your current one.')
  }

  admin.password = newPassword
  admin.passwordChangedAt = new Date()
  admin.tokenVersion = (admin.tokenVersion || 0) + 1
  await admin.save()

  await sendPasswordChangedNotice({ to: admin.email, firstName: admin.firstName }).catch(() => {})
  // Other sessions are now revoked; give this one a fresh refresh token.
  res.json(await issueSession(res, admin))
}

export async function requestEmailChange(req, res) {
  const { currentPassword } = req.body
  const newEmail = lowerEmail(req.body.newEmail)
  const admin = await loadMe(req, '+password')

  if (typeof currentPassword !== 'string' || !(await admin.comparePassword(currentPassword))) {
    throw new ApiError(400, 'Your current password is incorrect.')
  }
  if (!isValidEmail(newEmail)) throw new ApiError(400, 'Enter a valid email address.')
  if (newEmail === admin.email) throw new ApiError(400, 'That is already your email.')
  if (await emailInUse(newEmail, admin._id)) {
    throw new ApiError(409, 'That email already belongs to an account.')
  }

  const { token, hash } = createToken()
  admin.pendingEmail = newEmail
  admin.emailChange = { tokenHash: hash, expiresAt: new Date(Date.now() + EMAIL_CHANGE_TTL_MS) }
  await admin.save()

  await sendEmailChangeConfirm({ to: newEmail, firstName: admin.firstName, token })
  res.json({ ok: true, pendingEmail: newEmail })
}