import fs from 'node:fs'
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
import { safeUploadPath } from '../middleware/upload.js'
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

function filesFrom(req) {
  const resume = req.files?.resume?.[0]
  const extras = req.files?.additionalFiles || []
  return {
    resume: resume?.filename,
    resumeName: cleanString(resume?.originalname, 254),
    additionalFiles: extras.map((file) => file.filename),
    additionalFileNames: extras.map((file) => cleanString(file.originalname, 254)),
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

async function removeUploadedFiles(files) {
  await Promise.all(
    files.filter(Boolean).map(async (file) => {
      const filePath = safeUploadPath(file.filename)
      if (!filePath) return
      try {
        await fs.promises.unlink(filePath)
      } catch (error) {
        if (error.code !== 'ENOENT') console.error(`Could not delete ${filePath}:`, error.message)
      }
    })
  )
}

export async function createApplication(req, res) {
  const body = req.body
  const required = ['firstName', 'lastName', 'email', 'position']
  for (const field of required) {
    if (!cleanString(body[field], 254)) {
      throw new ApiError(400, `Please provide ${field.replace(/([A-Z])/g, ' $1').toLowerCase()}.`)
    }
  }
  if (!isValidEmail(body.email)) throw new ApiError(400, 'Enter a valid email address.')
  if (req.auth?.role !== 'applicant' && isReservedEmail(body.email)) {
    throw new ApiError(400, RESERVED_EMAIL_MESSAGE)
  }
  if (body.consent !== 'yes' && body.consent !== 'true' && body.consent !== 'on') {
    throw new ApiError(400, 'Please agree to the privacy notice before applying.')
  }

  const source = cleanString(body.source, 80)
  if (source && !APPLICATION_SOURCES.includes(source)) {
    throw new ApiError(400, 'Choose a valid option for where you learned about this job opening.')
  }

  // A signed-in applicant keeps their existing account; never create a second
  // one from the public form, and use the stored details for the new application.
  const linkedUser =
    req.auth?.role === 'applicant'
      ? await User.findById(req.auth.id)
          .select('firstName lastName username email phone')
          .lean()
      : null

  const wantsAccount = !linkedUser && Boolean(cleanString(body.username, 40) && cleanString(body.password, 72))
  let user = null
  if (wantsAccount) {
    if (String(body.password).length < 8) {
      throw new ApiError(400, 'Password must be at least 8 characters.')
    }
    user = await User.create({
      firstName: cleanString(body.firstName, 80),
      lastName: cleanString(body.lastName, 80),
      username: cleanString(body.username, 40).toLowerCase(),
      email: lowerEmail(body.email),
      phone: cleanString(body.phone, 24),
      position: cleanString(body.position, 120),
      password: String(body.password),
      consentGivenAt: new Date(),
    }).catch((error) => {
      if (error.code === 11000) {
        throw new ApiError(409, 'That username or email is already registered. Sign in instead.')
      }
      throw error
    })
  }

  let job = null
  if (body.job && mongoose.isValidObjectId(body.job)) {
    job = await Job.findById(body.job).select('_id')
  }

  // Same rule the Browse roles page shows: one application per role, three roles
  // per account. Enforce it here too so a direct POST cannot bypass the UI.
  if (linkedUser) {
    const existing = await Application.find({ user: linkedUser._id })
      .select('job position')
      .lean()

    if (existing.length >= MAX_APPLICATIONS_PER_USER) {
      throw new ApiError(
        409,
        `You have already applied for ${MAX_APPLICATIONS_PER_USER} roles. You can apply to up to ${MAX_APPLICATIONS_PER_USER} roles.`
      )
    }

    const requestedRole = roleKey(body.position)
    const alreadyApplied = existing.some((item) => {
      const sameJob = job && item.job && String(item.job) === String(job._id)
      const sameTitle = roleKey(item.position) === requestedRole
      return sameJob || sameTitle
    })
    if (alreadyApplied) {
      throw new ApiError(409, 'You already applied for this role. Choose another role.')
    }
  }

  const applicant = linkedUser || user
  const application = await Application.create({
    user: applicant?._id,
    firstName: cleanString(applicant?.firstName || body.firstName, 80),
    lastName: cleanString(applicant?.lastName || body.lastName, 80),
    username: applicant?.username || cleanString(body.username, 40).toLowerCase(),
    email: lowerEmail(applicant?.email || body.email),
    phone: cleanString(applicant?.phone || body.phone, 24),
    position: cleanString(body.position, 120),
    job: job?._id,
    note: cleanString(body.note, 2000),
    source: source || undefined,
    ...filesFrom(req),
    consentGivenAt: new Date(),
    timeline: [{ status: 'New', note: 'Application received.' }],
  })

  const result = application.toJSON()
  if (applicant) result.accountId = String(applicant._id)
  res.status(201).json(result)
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

  const [items, total, statusRows] = await Promise.all([
    Application.find(filter).sort({ createdAt: -1 }),
    Application.countDocuments(),
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ])

  // One count per stage for the dashboard pipeline; statuses are a fixed enum.
  const byStatus = Object.fromEntries(APPLICATION_STATUSES.map((status) => [status, 0]))
  for (const row of statusRows) {
    if (row?._id && Object.hasOwn(byStatus, row._id)) byStatus[row._id] = row.count
  }

  res.json({
    items: items.map((item) => item.toJSON()),
    counts: {
      total,
      new: byStatus.New,
      interview: byStatus.Interview,
      byStatus,
    },
  })
}

export async function myApplications(req, res) {
  const items = await Application.find({ user: req.auth.id }).sort({ createdAt: -1 })
  res.json(items.map((item) => item.toJSON()))
}

export async function getApplication(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  res.json(application.toJSON())
}

export async function updateApplication(req, res) {
  if (req.body.status !== undefined) {
    throw new ApiError(400, 'Application status is managed by the hiring review workflow.')
  }

  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  const { note } = req.body
  if (note) {
    application.note = cleanString(note, 2000)
  }

  await application.save()
  res.json(application.toJSON())
}

/** Opening an application for the first time moves it out of "New". */
export async function markApplicationInReview(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  if (application.status === 'New') {
    const staff = await actingStaff(req)
    moveToStage(application, 'In review', staff, 'HR opened this application.')
    await application.save()
  }

  res.json(application.toJSON())
}

/** The "Proceed" action: advance exactly one stage along the hiring pipeline. */
export async function advanceApplicationStage(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  const index = APPLICATION_PIPELINE.indexOf(application.status)
  if (index === -1) {
    throw new ApiError(409, 'This application is closed. It cannot move forward.')
  }
  const nextStatus = APPLICATION_PIPELINE[index + 1]
  if (!nextStatus) {
    throw new ApiError(409, 'This application is already at the final stage.')
  }

  const staff = await actingStaff(req)
  moveToStage(application, nextStatus, staff, req.body?.note)
  await application.save()

  res.json(application.toJSON())
}

/** Explicit stage changes (used to reject an application). No password prompt. */
export async function updateApplicationStatus(req, res) {
  const { status, note } = req.body
  if (!APPLICATION_STATUSES.includes(status)) {
    throw new ApiError(400, 'Choose a valid application status.')
  }

  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  const staff = await actingStaff(req)
  moveToStage(application, status, staff, note)
  await application.save()

  res.json(application.toJSON())
}

export async function deleteApplication(req, res) {
  const application = await Application.findByIdAndDelete(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  await removeUploadedFiles([
    application.resume && { filename: application.resume },
    ...(application.additionalFiles || []).map((filename) => ({ filename })),
  ])

  res.status(204).end()
}

function sendFile(req, res, filename, originalName, label) {
  const filePath = safeUploadPath(filename)
  if (!filePath || !fs.existsSync(filePath)) {
    throw new ApiError(404, `No ${label} was uploaded for this application.`)
  }
  const safeName = path.basename(cleanString(originalName || label, 254)).replace(/["\r\n]/g, '')
  res.download(filePath, safeName || label)
}

export async function downloadResume(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only download files from your own application.')
  }
  sendFile(req, res, application.resume, application.resumeName, 'resume')
}

export async function downloadAttachment(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only download files from your own application.')
  }
  const index = Number(req.params.index)
  const filename = application.additionalFiles?.[index]
  if (!Number.isInteger(index) || index < 0 || !filename) {
    throw new ApiError(404, 'That attachment was not found.')
  }
  sendFile(req, res, filename, application.additionalFileNames?.[index], `attachment-${index}`)
}

/** Inline variant of sendFile for the HR document preview dialog. The type is
    derived from the stored extension, never from a client-supplied value. */
function sendPreview(req, res, filename, label) {
  const filePath = safeUploadPath(filename)
  if (!filePath || !fs.existsSync(filePath)) {
    throw new ApiError(404, `No ${label} was uploaded for this application.`)
  }
  res.type(path.extname(filePath).toLowerCase())
  res.set('Content-Disposition', 'inline')
  res.set('Cache-Control', 'private, no-store')
  res.sendFile(filePath)
}

export async function previewResume(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only preview files from your own application.')
  }
  sendPreview(req, res, application.resume, 'resume')
}

export async function previewAttachment(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only preview files from your own application.')
  }
  const index = Number(req.params.index)
  const filename = application.additionalFiles?.[index]
  if (!Number.isInteger(index) || index < 0 || !filename) {
    throw new ApiError(404, 'That attachment was not found.')
  }
  sendPreview(req, res, filename, `attachment-${index}`)
}

export async function addMyDocuments(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only add files to your own application.')
  }

  // multer.array() puts files directly in req.files; fields() uses named keys.
  const files = Array.isArray(req.files) ? req.files : req.files?.documents || []
  const total = (application.additionalFiles?.length || 0) + files.length
  if (!files.length) throw new ApiError(400, 'Choose at least one file to upload.')
  if (total > 6) {
    await removeUploadedFiles(files)
    throw new ApiError(400, 'You can attach up to 6 extra files. Remove an old file first.')
  }

  application.additionalFiles.push(...files.map((file) => file.filename))
  application.additionalFileNames.push(...files.map((file) => cleanString(file.originalname, 254)))
  try {
    await application.save()
  } catch (error) {
    await removeUploadedFiles(files)
    throw error
  }
  res.json(application.toJSON())
}

export async function updateMyPosition(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only edit your own application.')
  }

  const position = cleanString(req.body?.position, 120)
  if (!position) throw new ApiError(400, 'Enter an applied position.')

  application.position = position
  await application.save()
  res.json(application.toJSON())
}
