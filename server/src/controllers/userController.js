<<<<<<< Updated upstream
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { User } from '../models/User.js'
import { ApiError } from '../middleware/error.js'
import { isValidObjectKey } from '../middleware/upload.js'
import { putObject, getObjectStream, deleteObject } from '../storage/r2.js'
=======
import { User } from '../models/User.js'
import { ApiError } from '../middleware/error.js'
import { deleteStoredFile, sendStoredFile, storeRequestFile } from '../services/fileStore.js'
>>>>>>> Stashed changes
import { cleanString, lowerEmail, pick } from '../utils/input.js'
import { USER_STATUSES, isStaffRole } from '../config/roles.js'
import { isReservedEmail, RESERVED_EMAIL_MESSAGE } from '../config/reservedEmails.js'

const EDITABLE = ['firstName', 'lastName', 'username', 'email', 'phone', 'position']

const CAPABILITIES = [
  'Valid driver’s license',
  'Available for weekend shifts',
  'Willing to travel',
  'Can lift heavy equipment',
]

const TEXT_LIMITS = {
  address: 300,
  sss: 40,
  pagibig: 40,
  philhealth: 40,
  availability: 60,
  workSetup: 60,
  expectedSalary: 60,
  notes: 2000,
}

function canAccess(req, id) {
  return isStaffRole(req.auth.role) || req.auth.id === String(id)
}

function normalizePatch(body) {
  const patch = pick(body, EDITABLE)
  if (patch.username !== undefined) patch.username = cleanString(patch.username, 40).toLowerCase()
  if (patch.email !== undefined) patch.email = lowerEmail(patch.email)
  if (patch.position !== undefined) patch.position = cleanString(patch.position, 120)
  if (patch.phone !== undefined) patch.phone = cleanString(patch.phone, 24)
  if (patch.firstName !== undefined) patch.firstName = cleanString(patch.firstName, 80)
  if (patch.lastName !== undefined) patch.lastName = cleanString(patch.lastName, 80)
  return patch
}

function normalizeCredentials(source = {}) {
  const result = {}
  const birthday = cleanString(source.birthday, 10)
  if (source.birthday === '' || source.birthday === null) {
    result.birthday = null
  } else if (birthday) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || Number.isNaN(Date.parse(birthday))) {
      throw new ApiError(400, 'Enter a valid birthday.')
    }
    if (new Date(birthday) > new Date()) throw new ApiError(400, 'Birthday cannot be in the future.')
    result.birthday = birthday
  }

  for (const [field, max] of Object.entries(TEXT_LIMITS)) {
    if (source[field] !== undefined) result[field] = cleanString(source[field], max)
  }

  if (source.experiences !== undefined) {
    if (!Array.isArray(source.experiences) || source.experiences.length > 20) {
      throw new ApiError(400, 'You can save up to 20 past experiences.')
    }
    result.experiences = source.experiences.map((item) => ({
      company: cleanString(item?.company, 120),
      role: cleanString(item?.role, 120),
      start: cleanString(item?.start, 7),
      end: cleanString(item?.end, 7),
      details: cleanString(item?.details, 2000),
      reference: cleanString(item?.reference, 200),
    }))
  }

  if (source.skills !== undefined) {
    if (!Array.isArray(source.skills) || source.skills.length > 30) {
      throw new ApiError(400, 'You can save up to 30 skills.')
    }
    result.skills = source.skills.map((skill) => cleanString(skill, 80)).filter(Boolean)
  }

  if (source.capabilities !== undefined) {
    if (!Array.isArray(source.capabilities)) throw new ApiError(400, 'Invalid capabilities.')
    result.capabilities = source.capabilities.filter((item) => CAPABILITIES.includes(item))
  }

  return result
}

<<<<<<< Updated upstream
async function removePhotoByKey(key) {
  await deleteObject(key)
=======
async function removeFile(filename) {
  await deleteStoredFile(filename)
>>>>>>> Stashed changes
}

export async function listUsers(req, res) {
  const users = await User.find().sort({ createdAt: -1 }).lean()
  res.json(users.map((user) => new User(user).toJSON()))
}

export async function getUser(req, res) {
  const { id } = req.params
  if (!canAccess(req, id)) throw new ApiError(403, 'You can only view your own account.')

  const user = await User.findById(id)
  if (!user) throw new ApiError(404, 'Account not found.')
  res.json(user.toJSON())
}

export async function updateUser(req, res) {
  const { id } = req.params
  if (!canAccess(req, id)) throw new ApiError(403, 'You can only edit your own account.')

  const patch = normalizePatch(req.body)

  // Applicants cannot change their login identity here. Without a password
  // re-check and verification of the new address, a stolen access token could
  // switch the email and then take the account over through password reset.
  if (!isStaffRole(req.auth.role)) {
    for (const field of ['email', 'username']) {
      if (patch[field] !== undefined) {
        throw new ApiError(403, 'Email and username cannot be changed here. Contact HR for help.')
      }
    }
  }

  if (patch.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patch.email)) {
    throw new ApiError(400, 'Enter a valid email address.')
  }
  if (patch.email && isReservedEmail(patch.email)) throw new ApiError(400, RESERVED_EMAIL_MESSAGE)
  if (patch.username && !/^[a-z0-9._-]{3,40}$/.test(patch.username)) {
    throw new ApiError(400, 'Username must be 3–40 letters, numbers, dots, dashes or underscores.')
  }

  const user = await User.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true })
  if (!user) throw new ApiError(404, 'Account not found.')
  res.json(user.toJSON())
}

function optionalDate(value, label) {
  if (value === undefined) return undefined
  if (value === '' || value === null) return null
  const text = cleanString(value, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(Date.parse(text))) {
    throw new ApiError(400, `Enter a valid ${label}.`)
  }
  return new Date(`${text}T00:00:00.000Z`)
}

/** Applicant -> Employee -> Former employee. Sudo / RST Admin only (see userRoute). */
export async function setUserStatus(req, res) {
  const { status } = req.body
  if (!USER_STATUSES.includes(status)) throw new ApiError(400, 'Choose a valid status.')

  const patch = { status }
  const dateHired = optionalDate(req.body.dateHired, 'date hired')
  const dateSeparated = optionalDate(req.body.dateSeparated, 'date separated')
  if (dateHired !== undefined) patch.dateHired = dateHired
  if (dateSeparated !== undefined) patch.dateSeparated = dateSeparated

  const user = await User.findByIdAndUpdate(req.params.id, { $set: patch }, { new: true, runValidators: true })
  if (!user) throw new ApiError(404, 'Account not found.')
  res.json(user.toJSON())
}

export async function updateCredentials(req, res) {
  const { id } = req.params
  if (!canAccess(req, id)) throw new ApiError(403, 'You can only edit your own credentials.')

  const credentials = normalizeCredentials(req.body?.credentials)
  const user = await User.findByIdAndUpdate(
    id,
    { $set: { credentials } },
    { new: true, runValidators: true }
  )
  if (!user) throw new ApiError(404, 'Account not found.')
  res.json(user.toJSON())
}

export async function uploadProfilePicture(req, res) {
  const { id } = req.params
  if (!canAccess(req, id)) throw new ApiError(403, 'You can only change your own photo.')
  if (!req.file) throw new ApiError(400, 'Choose a JPG, PNG or WEBP image to upload.')

  const storedId = await storeRequestFile(req, req.file)
  if (!storedId) throw new ApiError(400, 'Choose a JPG, PNG or WEBP image to upload.')

  const user = await User.findById(id)
  if (!user) throw new ApiError(404, 'Account not found.')
<<<<<<< Updated upstream

  const ext = path.extname(req.file.originalname || '').toLowerCase()
  const key = `profiles/${randomUUID()}${ext}`
  const previousKey = user.profilePictureKey

=======

  const previous = user.profilePicture
  user.profilePicture = storedId
  user.profilePictureName = cleanString(req.file.originalname, 254)
>>>>>>> Stashed changes
  try {
    await putObject({ key, body: req.file.buffer, contentType: req.file.mimetype })
    req.uploadedKey = key
    user.profilePictureKey = key
    user.profilePictureName = cleanString(req.file.originalname, 254)
    user.profilePictureMime = req.file.mimetype
    await user.save()
    req.uploadedKey = undefined
  } catch (error) {
<<<<<<< Updated upstream
    await deleteObject(key)
    throw error
  }

  if (previousKey && previousKey !== key) await removePhotoByKey(previousKey)
=======
    await removeFile(storedId)
    throw error
  }
  if (previous && previous !== storedId) await removeFile(previous)
>>>>>>> Stashed changes

  res.json(user.toJSON())
}

export async function getProfilePicture(req, res) {
  const { id } = req.params
  if (!canAccess(req, id)) throw new ApiError(403, 'You can only view your own photo.')

<<<<<<< Updated upstream
  const user = await User.findById(id).select('profilePictureKey profilePictureName')
  const key = user?.profilePictureKey
  if (!isValidObjectKey(key)) throw new ApiError(404, 'No profile photo was uploaded.')

  try {
    const stream = await getObjectStream(key)
    res.set('Cache-Control', 'private, no-store')
    res.type(path.extname(key).toLowerCase())
    if (stream && typeof stream.pipe === 'function') {
      stream.pipe(res)
    } else {
      const buf = Buffer.from(await stream.transformToByteArray())
      res.send(buf)
    }
  } catch (error) {
    throw new ApiError(404, 'No profile photo was uploaded.')
  }
=======
  const user = await User.findById(id).select('profilePicture')
  const sent = await sendStoredFile(res, user?.profilePicture, { inline: true })
  if (!sent) throw new ApiError(404, 'No profile photo was uploaded.')
>>>>>>> Stashed changes
}

export async function deleteUser(req, res) {
  const { id } = req.params
  if (!canAccess(req, id)) throw new ApiError(403, 'You cannot delete this account.')

  const user = await User.findByIdAndDelete(id)
  if (!user) throw new ApiError(404, 'Account not found.')
  if (user.profilePictureKey) await removePhotoByKey(user.profilePictureKey)

  res.status(204).end()
}
