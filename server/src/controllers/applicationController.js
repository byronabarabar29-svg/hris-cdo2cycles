import path from 'node:path'
import mongoose from 'mongoose'
import {
  Application,
  APPLICATION_PIPELINE,
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
} from '../models/Application.js'
import { Admin } from '../models/Admin.js'
import { Job } from '../models/Job.js'
import { User } from '../models/User.js'
import { ApiError } from '../middleware/error.js'
import {
  copyStoredFile,
  deleteStoredFile,
  sendStoredFile,
  storeRequestFile,
} from '../services/fileStore.js'
import {
  cleanString,
  escapeRegex,
  isValidEmail,
  lowerEmail,
} from '../utils/input.js'
import { isStaffRole } from '../config/roles.js'
import { isReservedEmail, RESERVED_EMAIL_MESSAGE } from '../config/reservedEmails.js'

const MAX_APPLICATIONS_PER_USER = 3
const roleKey = (value = '') => cleanString(value, 120).toLowerCase()

async function filesFrom(req) {
  const resume = req.files?.resume?.[0]
  const extras = req.files?.additionalFiles || []
  const stored = {
    resume: resume ? await storeRequestFile(req, resume) : undefined,
    resumeName: cleanString(resume?.originalname, 254),
    additionalFiles: [],
    additionalFileNames: extras.map((file) => cleanString(file.originalname, 254)),
  }
  for (const file of extras) {
    const id = await storeRequestFile(req, file)
    if (id) stored.additionalFiles.push(id)
  }
  return stored
}

/** Copy one uploaded file so each application owns its own copies. */
async function copyUpload(fileId) {
  return copyStoredFile(fileId)
}

/** Duplicate a submission's files for an additional application. */
async function copyFiles(files) {
>>>>>>> Stashed changes
  const copies = []
  const result = {
    resumeKey: undefined,
    resumeName: files.resumeName,
    resumeMime: files.resumeMime,
    additionalFiles: [],
    additionalFileNames: files.additionalFileNames || [],
    additionalFileMimes: files.additionalFileMimes || [],
  }
  try {
    if (files.resumeKey) {
      const ext = path.extname(files.resumeKey).toLowerCase()
      const key = `${prefix}${randomUUID()}${ext}`
      await copyObject({ fromKey: files.resumeKey, toKey: key })
      copies.push(key)
      result.resumeKey = key
    }
    for (let i = 0; i < (files.additionalFiles || []).length; i += 1) {
      const fromKey = files.additionalFiles[i]
      const ext = path.extname(fromKey).toLowerCase()
      const key = `${prefix}${randomUUID()}${ext}`
      await copyObject({ fromKey, toKey: key })
      copies.push(key)
      result.additionalFiles.push(key)
    }
    result.additionalFileNames = [...(files.additionalFileNames || [])]
    result.additionalFileMimes = [...(files.additionalFileMimes || [])]
    return result
  } catch (error) {
    // A half-copied submission must not leave orphaned applicant files.
    await removeUploadedFiles(copies)
    throw error
  }
}

function canAccessApplication(req, application) {
  return isStaffRole(req.auth.role) || String(application.user || '') === String(req.auth.id)
}

/** The signed-in staff member, for timeline entries. */
async function actingStaff(req) {
  const admin = await Admin.findById(req.auth.id).select('firstName lastName')
  if (!admin) throw new ApiError(401, 'Your account could not be found. Please sign in again.')
  return {
    id: admin._id,
    name: [admin.firstName, admin.lastName].filter(Boolean).join(' '),
  }
}

/** Writes a stage change and its timeline entry in one place. */
function moveToStage(application, status, staff, note) {
  application.status = status
  application.timeline.push({
    status,
    note: cleanString(note, 2000),
    at: new Date(),
    by: staff.id,
    byName: staff.name,
  })
}

<<<<<<< Updated upstream
async function removeApplicationFiles(application) {
  const keys = []
  if (application.resumeKey) keys.push(application.resumeKey)
  if (Array.isArray(application.additionalFiles)) keys.push(...application.additionalFiles)
  await Promise.all(keys.filter(Boolean).map((key) => deleteObject(key)))
=======
async function removeUploadedFiles(files) {
  await Promise.all(
    files.filter(Boolean).map((file) => deleteStoredFile(file.filename))
  )
}

export async function createApplication(req, res) {
  const body = req.body
  const required = ['firstName', 'lastName', 'email']
  for (const field of required) {
    if (!cleanString(body[field], 254)) {
      throw new ApiError(400, `Please fill in your ${field}.`)
    }
  }

  const email = lowerEmail(body.email)
  if (!isValidEmail(email)) throw new ApiError(400, 'Enter a valid email address.')
  if (isReservedEmail(email)) throw new ApiError(403, RESERVED_EMAIL_MESSAGE)

  const consent = body.consent === true || body.consent === 'true' || body.consent === 'on'
  if (!consent) {
    throw new ApiError(400, 'Please confirm that you agree to the privacy notice before applying.')
  }

  const selected = Array.isArray(body.positions) ? body.positions : []
  const roleNames = (selected.length ? selected : [body.position])
    .map((value) => cleanString(value, 120))
    .filter(Boolean)
  const uniqueRoles = [...new Set(roleNames.map(roleKey))]
  if (!uniqueRoles.length) throw new ApiError(400, 'Please choose at least one position to apply for.')
  if (uniqueRoles.length > MAX_APPLICATIONS_PER_USER) {
    throw new ApiError(400, `You can apply for up to ${MAX_APPLICATIONS_PER_USER} roles at a time.`)
  }

  // Public apply uses real open job postings, not free-text roles. A job may
  // appear more than once (different listings/locations), so duplicate picks
  // are rejected by title and never create duplicate applications.
  const roles = []
  for (const key of uniqueRoles) {
    const matches = await Job.find({
      status: 'Open',
      position: { $regex: new RegExp(`^${escapeRegex(key)}$`, 'i') },
    })
      .sort({ title: 1, _id: 1 })
      .limit(2)
      .select('_id title')
    if (!matches.length) {
      throw new ApiError(400, `"${key}" is not open for applications right now.`)
    }
    if (matches.length > 1) {
      throw new ApiError(400, `There is more than one open listing for "${key}". Please contact HR.`)
    }
    roles.push({ job: matches[0]._id, position: matches[0].title })
  }

  // Signed-in applicants use their own account; public applicants get a
  // "pending" user record (no password) that their real account can claim later.
  let linkedUser = null
  if (req.auth?.id) {
    linkedUser = await User.findById(req.auth.id)
    if (!linkedUser) throw new ApiError(401, 'Your account could not be found. Please sign in again.')
  }

  const user = linkedUser || await User.findOne({ email })
  if (user?.status === 'Pending') {
    throw new ApiError(
      409,
      'An application for this email is already being reviewed. Sign in with your email to check its status.'
    )
  }
  if (!linkedUser && user?.passwordHash) {
    throw new ApiError(
      409,
      'An account with this email already exists. Sign in first, then apply from your dashboard.'
    )
  }

  const claimed = roles.map((role) => roleKey(role.position))
  if (user) {
    const existing = await Application.find({ user: user._id }).select('job position')
    const taken = existing.filter((application) => {
      const sameJob = application.job && roles.some((role) => String(role.job) === String(application.job))
      const sameTitle = claimed.includes(roleKey(application.position))
      return sameJob || sameTitle
    })
    if (taken.length) {
      const names = [...new Set(taken.map((item) => item.position))].join(', ')
      throw new ApiError(409, `You already applied for ${names}. Choose another role.`)
    }
    const remaining = MAX_APPLICATIONS_PER_USER - existing.length
    if (roles.length > remaining) {
      throw new ApiError(
        409,
        remaining <= 0
          ? `This account has already reached the ${MAX_APPLICATIONS_PER_USER}-application limit.`
          : `You can only add ${remaining} more application${remaining === 1 ? '' : 's'} for this account.`
      )
    }
  } else {
    const existing = await Application.find({
      email,
      $or: [{ user: { $exists: false } }, { user: null }],
    }).select('job position')
    const clashes = existing.filter((application) =>
      roles.some((role) => {
        const sameJob = application.job && String(application.job) === String(role.job)
        const sameTitle = roleKey(application.position) === roleKey(role.position)
        return sameJob || sameTitle
      })
    )
    if (clashes.length) {
      const names = [...new Set(clashes.map((role) => role.position))].join(', ')
      throw new ApiError(409, `You already applied for ${names}. Choose another role.`)
    }
  }

  const applicant = linkedUser || user
  const shared = {
    user: applicant?._id,
    firstName: cleanString(applicant?.firstName || body.firstName, 80),
    lastName: cleanString(applicant?.lastName || body.lastName, 80),
    username: applicant?.username || cleanString(body.username, 40).toLowerCase(),
    email: lowerEmail(applicant?.email || body.email),
    phone: cleanString(applicant?.phone || body.phone, 24),
    note: cleanString(body.note, 2000),
    source: sourceValue(body.source),
    consentGivenAt: new Date(),
    timeline: [{ status: 'New', note: 'Application received.' }],
  }

  // Each new application gets its own copy of the uploaded files, otherwise
  // deleting one application would remove files still used by the others.
  const baseFiles = await filesFrom(req)
  const created = []
  const clonedKeys = []
  try {
    for (let index = 0; index < roles.length; index += 1) {
      let files = baseFiles
      if (index > 0) {
        files = await copyFiles(baseFiles, 'applications/')
        if (files.resumeKey) clonedKeys.push(files.resumeKey)
        clonedKeys.push(...(files.additionalFiles || []))
      }
      created.push(
        await Application.create({
          ...shared,
          position: roles[index].position,
          job: roles[index].job,
          resumeKey: files.resumeKey,
          resumeName: files.resumeName,
          resumeMime: files.resumeMime,
          additionalFiles: files.additionalFiles || [],
          additionalFileNames: files.additionalFileNames || [],
          additionalFileMimes: files.additionalFileMimes || [],
        })
      )
    }
  } catch (error) {
    if (created.length) {
      await Application.deleteMany({ _id: { $in: created.map((item) => item._id) } })
    }
    await Promise.all(clonedKeys.map((key) => deleteObject(key)))
    throw error
  }

  // Files are now owned by application records; prevent asyncHandler/error
  // middleware from treating them as abandoned request uploads.
  req.storedFileIds = []

  const result = created[0].toJSON()
  if (applicant) result.accountId = String(applicant._id)
  if (created.length > 1) {
    result.positions = created.map((item) => item.position)
    result.applications = created.map((item) => item.toJSON())
  }
  res.status(201).json(result)
}

function sourceValue(value) {
  const source = cleanString(value, 40)
  return APPLICATION_SOURCES.includes(source) ? source : undefined
}

export async function listApplications(req, res) {
  const filter = {}
  const q = cleanString(req.query.q, 120)
  const status = cleanString(req.query.status, 40)
  const job = cleanString(req.query.job, 40)

  if (status && APPLICATION_STATUSES.includes(status)) filter.status = status
  if (job && mongoose.isValidObjectId(job)) filter.job = job
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i')
    filter.$or = [
      { firstName: pattern },
      { lastName: pattern },
      { email: pattern },
      { position: pattern },
    ]
  }

  const [applications, totals] = await Promise.all([
    Application.find(filter).sort({ createdAt: -1 }).limit(200),
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ])

  const counts = { All: 0 }
  for (const state of APPLICATION_STATUSES) counts[state] = 0
  for (const row of totals) {
    counts[row._id] = row.count
    counts.All += row.count
  }

  res.json({ applications: applications.map((application) => application.toJSON()), counts })
}

export async function getApplication(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  res.json(application.toJSON())
}

export async function myApplications(req, res) {
  const applications = await Application.find({ user: req.auth.id }).sort({ createdAt: -1 }).limit(100)
  res.json({ applications: applications.map((application) => application.toJSON()) })
}

export async function updateApplication(req, res) {
  const note = cleanString(req.body.notes ?? req.body.note, 2000)
  if (!note) throw new ApiError(400, 'Enter a note before saving.')

  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  application.note = note
  await application.save()
  res.json(application.toJSON())
}

export async function updateApplicationStatus(req, res) {
  const status = cleanString(req.body.status, 40)
  if (!APPLICATION_STATUSES.includes(status)) {
    throw new ApiError(400, 'Choose a valid application status.')
  }

  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  if (application.status === status) return res.json(application.toJSON())

  const staff = await actingStaff(req)
  moveToStage(application, status, staff, req.body.note)

  await application.save()
  res.json(application.toJSON())
}

export async function markApplicationInReview(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  if (application.status !== 'New') return res.json(application.toJSON())

  const staff = await actingStaff(req)
  moveToStage(application, 'In review', staff, 'Opened by HR.')
  await application.save()
  res.json(application.toJSON())
}

export async function advanceApplicationStage(req, res) {
  const status = cleanString(req.body.status, 40)
  const allowed = ['Interview', 'Offer', 'Hired']
  if (!allowed.includes(status)) {
    throw new ApiError(400, 'Choose a valid next hiring step.')
  }

  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  const current = APPLICATION_PIPELINE.indexOf(application.status)
  const next = APPLICATION_PIPELINE.indexOf(status)
  if (current === -1 || next !== current + 1) {
    throw new ApiError(400, `This application cannot move to ${status} from ${application.status}.`)
  }

  const note = cleanString(req.body.note, 2000)
  if (status === 'Hired' && !note) {
    throw new ApiError(400, 'Add a short note before marking this applicant as hired.')
  }

  const staff = await actingStaff(req)
  moveToStage(application, status, staff, note)
  await application.save()
  res.json(application.toJSON())
}

export async function deleteApplication(req, res) {
  const application = await Application.findByIdAndDelete(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  await removeApplicationFiles(application)
  res.status(204).end()
}

async function sendFile(res, fileId, originalName, label) {
  const safeName = path.basename(cleanString(originalName || label, 254)).replace(/["\r\n]/g, '')
  const sent = await sendStoredFile(res, fileId, { downloadName: safeName || label })
  if (!sent) throw new ApiError(404, `No ${label} was uploaded for this application.`)
}

export async function downloadResume(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only download files from your own application.')
  }
  await sendFile(res, application.resume, application.resumeName, 'resume')
}

export async function downloadAttachment(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only download files from your own application.')
  }
  const index = Number(req.params.index)
  const key = application.additionalFiles?.[index]
  if (!Number.isInteger(index) || index < 0 || !key) {
    throw new ApiError(404, 'That attachment was not found.')
  }
  await sendFile(res, filename, application.additionalFileNames?.[index], `attachment-${index}`)
}

/** Inline variant of sendFile for the HR document preview dialog. The type is
    derived from the stored file, never from a client-supplied value. */
async function sendPreview(res, fileId, label) {
  const sent = await sendStoredFile(res, fileId, { inline: true })
  if (!sent) throw new ApiError(404, `No ${label} was uploaded for this application.`)
}

export async function previewResume(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only preview files from your own application.')
  }
  await sendPreview(res, application.resume, 'resume')
}

export async function previewAttachment(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only preview files from your own application.')
  }
  const index = Number(req.params.index)
  const key = application.additionalFiles?.[index]
  if (!Number.isInteger(index) || index < 0 || !key) {
    throw new ApiError(404, 'That attachment was not found.')
  }
  await sendPreview(res, filename, `attachment-${index}`)
}

export async function addMyDocuments(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only add files to your own application.')
  }

  const files = Array.isArray(req.files) ? req.files : req.files?.documents || []
  const total = (application.additionalFiles?.length || 0) + files.length
  if (!files.length) throw new ApiError(400, 'Choose at least one file to upload.')
<<<<<<< Updated upstream
  if (total > 6) throw new ApiError(400, 'You can attach up to 6 extra files. Remove an old file first.')

  const uploadedKeys = []
=======
  if (total > 6) {
    throw new ApiError(400, 'You can attach up to 6 extra files. Remove an old file first.')
  }

  const storedIds = []
  for (const file of files) {
    const id = await storeRequestFile(req, file)
    if (id) storedIds.push(id)
  }

  application.additionalFiles.push(...storedIds)
  application.additionalFileNames.push(...files.map((file) => cleanString(file.originalname, 254)))
>>>>>>> Stashed changes
  try {
    for (const file of files) {
      const ext = path.extname(file.originalname || '').toLowerCase()
      const key = `applications/${randomUUID()}${ext}`
      await putObject({ key, body: file.buffer, contentType: file.mimetype })
      uploadedKeys.push(key)
      application.additionalFiles.push(key)
      application.additionalFileNames.push(cleanString(file.originalname, 254))
      application.additionalFileMimes.push(file.mimetype)
    }
    await application.save()
  } catch (error) {
    await removeUploadedFiles(storedIds.map((filename) => ({ filename })))
    throw error
  }
  // Files are now owned by the application; prevent asyncHandler from deleting
  // them if a later middleware throws after the response.
  req.storedFileIds = (req.storedFileIds || []).filter((id) => !storedIds.includes(id))

  res.json(application.toJSON())
}

export async function updateMyPosition(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only edit your own application.')
  }

  const position = cleanString(req.body.position, 120)
  if (!position) throw new ApiError(400, 'Choose a position.')

  const job = await Job.findOne({
    status: 'Open',
    position: { $regex: new RegExp(`^${escapeRegex(position)}$`, 'i') },
  }).select('_id title')
  if (!job) throw new ApiError(400, `"${position}" is not open for applications right now.`)

  const duplicate = await Application.findOne({
    _id: { $ne: application._id },
    user: application.user || req.auth.id,
    $or: [{ job: job._id }, { position: { $regex: new RegExp(`^${escapeRegex(job.title)}$`, 'i') } }],
  }).select('_id')
  if (duplicate) throw new ApiError(409, `You already applied for ${job.title}.`)

  application.position = job.title
  application.job = job._id
  await application.save()
  res.json(application.toJSON())
}
