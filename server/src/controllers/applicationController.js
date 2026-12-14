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
<<<<<<< Updated upstream
import { isValidObjectKey } from '../middleware/upload.js'
import { putObject, copyObject, getObjectStream, deleteObject } from '../storage/r2.js'
=======
import {
  copyStoredFile,
  deleteStoredFile,
  sendStoredFile,
  storeRequestFile,
} from '../services/fileStore.js'
>>>>>>> Stashed changes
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

<<<<<<< Updated upstream
async function filesFromReq(req, prefix = '') {
  const resume = req.files?.resume?.[0]
  const extras = req.files?.additionalFiles || []
  const uploadedKeys = []
  const result = {
    resumeKey: undefined,
    resumeName: undefined,
    resumeMime: undefined,
    additionalFiles: [],
    additionalFileNames: [],
    additionalFileMimes: [],
  }
  if (resume) {
    const ext = path.extname(resume.originalname || '').toLowerCase()
    const key = `${prefix}${randomUUID()}${ext}`
    await putObject({ key, body: resume.buffer, contentType: resume.mimetype })
    uploadedKeys.push(key)
    result.resumeKey = key
    result.resumeName = cleanString(resume.originalname, 254)
    result.resumeMime = resume.mimetype
  }
  for (const file of extras) {
    const ext = path.extname(file.originalname || '').toLowerCase()
    const key = `${prefix}${randomUUID()}${ext}`
    await putObject({ key, body: file.buffer, contentType: file.mimetype })
    uploadedKeys.push(key)
    result.additionalFiles.push(key)
    result.additionalFileNames.push(cleanString(file.originalname, 254))
    result.additionalFileMimes.push(file.mimetype)
  }
  req.uploadedKeys = [...(req.uploadedKeys || []), ...uploadedKeys]
  return result
}

/** Duplicate a submission's files for an additional application (copy in R2). */
async function copyFiles(files, prefix = '') {
=======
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
    await Promise.all(copies.map((k) => deleteObject(k)))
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
>>>>>>> Stashed changes
}

export async function createApplication(req, res) {
  const body = req.body
  const required = ['firstName', 'lastName', 'email']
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

  // Step 1 of the form asks whether the applicant wants one role or several.
  // Several roles arrive as repeated `jobs` ids and become one application per
  // role, so each role stays filterable and countable for HR.
  const multipleRoles = body.applyMode === 'many' || body.jobs !== undefined
  const roles = []
  if (multipleRoles) {
    const jobIds = (Array.isArray(body.jobs) ? body.jobs : [body.jobs])
      .map((value) => cleanString(value, 40))
      .filter(Boolean)
    if (jobIds.length === 0) throw new ApiError(400, 'Check at least one role.')
    if (jobIds.length > MAX_APPLICATIONS_PER_USER) {
      throw new ApiError(400, `Check up to ${MAX_APPLICATIONS_PER_USER} roles.`)
    }
    const uniqueIds = [...new Set(jobIds)]
    if (uniqueIds.length !== jobIds.length) throw new ApiError(400, 'Choose each role once.')
    if (!uniqueIds.every((id) => mongoose.isValidObjectId(id))) {
      throw new ApiError(400, 'Choose a valid role.')
    }

    const selectedJobs = await Job.find({ _id: { $in: uniqueIds }, status: 'open' })
      .select('_id title')
      .lean()
    if (selectedJobs.length !== uniqueIds.length) {
      throw new ApiError(409, 'One of the selected roles is no longer open. Refresh the page and choose again.')
    }
    const byId = new Map(selectedJobs.map((item) => [String(item._id), item]))
    for (const id of uniqueIds) {
      const found = byId.get(String(id))
      roles.push({ position: cleanString(found.title, 120), job: found._id })
    }
    const titles = roles.map((role) => roleKey(role.position))
    if (new Set(titles).size !== titles.length) {
      throw new ApiError(400, 'Choose each role once.')
    }
  } else {
    const position = cleanString(body.position, 120)
    if (!position) throw new ApiError(400, 'Please choose the role you are applying for.')
    let job = null
    if (body.job && mongoose.isValidObjectId(body.job)) {
      job = await Job.findById(body.job).select('_id')
    }
    roles.push({ position, job: job?._id })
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
      position: roles[0].position,
      password: String(body.password),
      consentGivenAt: new Date(),
    }).catch((error) => {
      if (error.code === 11000) {
        throw new ApiError(409, 'That username or email is already registered. Sign in instead.')
      }
      throw error
    })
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

    const remaining = MAX_APPLICATIONS_PER_USER - existing.length
    if (roles.length > remaining) {
      throw new ApiError(
        409,
        `You can apply to ${remaining} more ${remaining === 1 ? 'role' : 'roles'}. You checked ${roles.length}.`
      )
    }

    const clashes = roles.filter((role) =>
      existing.some((item) => {
        const sameJob = role.job && item.job && String(item.job) === String(role.job)
        const sameTitle = roleKey(item.position) === roleKey(role.position)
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
    source: source || undefined,
    consentGivenAt: new Date(),
    timeline: [{ status: 'New', note: 'Application received.' }],
  }

  // Each new application gets its own copy of the uploaded files, otherwise
  // deleting one application would remove files still used by the others.
<<<<<<< Updated upstream
  const baseFiles = await filesFromReq(req, 'applications/')
=======
  const baseFiles = await filesFrom(req)
>>>>>>> Stashed changes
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

  const result = created[0].toJSON()
  if (applicant) result.accountId = String(applicant._id)
  if (created.length > 1) {
    result.positions = created.map((item) => item.position)
    result.applications = created.map((item) => item.toJSON())
  }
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
  await removeApplicationFiles(application)
  res.status(204).end()
}

<<<<<<< Updated upstream
async function sendFile(req, res, key, originalName, label) {
  if (!isValidObjectKey(key)) throw new ApiError(404, `No ${label} was uploaded for this application.`)
  try {
    const stream = await getObjectStream(key)
    const safeName = path.basename(cleanString(originalName || label, 254)).replace(/["\r\n]/g, '')
    res.set('Content-Disposition', `attachment; filename="${safeName || label}"`)
    res.set('Cache-Control', 'private, no-store')
    if (stream && typeof stream.pipe === 'function') {
      stream.pipe(res)
    } else {
      const buf = Buffer.from(await stream.transformToByteArray())
      res.send(buf)
    }
  } catch (error) {
    throw new ApiError(404, `No ${label} was uploaded for this application.`)
  }
=======
async function sendFile(res, fileId, originalName, label) {
  const safeName = path.basename(cleanString(originalName || label, 254)).replace(/["\r\n]/g, '')
  const sent = await sendStoredFile(res, fileId, { downloadName: safeName || label })
  if (!sent) throw new ApiError(404, `No ${label} was uploaded for this application.`)
>>>>>>> Stashed changes
}

export async function downloadResume(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only download files from your own application.')
  }
<<<<<<< Updated upstream
  await sendFile(req, res, application.resumeKey, application.resumeName, 'resume')
=======
  await sendFile(res, application.resume, application.resumeName, 'resume')
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
  await sendFile(req, res, key, application.additionalFileNames?.[index], `attachment-${index}`)
}

async function sendPreview(req, res, key, label) {
  if (!isValidObjectKey(key)) throw new ApiError(404, `No ${label} was uploaded for this application.`)
  try {
    const stream = await getObjectStream(key)
    res.type(path.extname(key).toLowerCase())
    res.set('Content-Disposition', 'inline')
    res.set('Cache-Control', 'private, no-store')
    if (stream && typeof stream.pipe === 'function') {
      stream.pipe(res)
    } else {
      const buf = Buffer.from(await stream.transformToByteArray())
      res.send(buf)
    }
  } catch (error) {
    throw new ApiError(404, `No ${label} was uploaded for this application.`)
  }
=======
  await sendFile(res, filename, application.additionalFileNames?.[index], `attachment-${index}`)
}

/** Inline variant of sendFile for the HR document preview dialog. The type is
    derived from the stored file, never from a client-supplied value. */
async function sendPreview(res, fileId, label) {
  const sent = await sendStoredFile(res, fileId, { inline: true })
  if (!sent) throw new ApiError(404, `No ${label} was uploaded for this application.`)
>>>>>>> Stashed changes
}

export async function previewResume(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (!canAccessApplication(req, application)) {
    throw new ApiError(403, 'You can only preview files from your own application.')
  }
<<<<<<< Updated upstream
  await sendPreview(req, res, application.resumeKey, 'resume')
=======
  await sendPreview(res, application.resume, 'resume')
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
  await sendPreview(req, res, key, `attachment-${index}`)
=======
  await sendPreview(res, filename, `attachment-${index}`)
>>>>>>> Stashed changes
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
<<<<<<< Updated upstream
    await Promise.all(uploadedKeys.map((key) => deleteObject(key)))
=======
    await removeUploadedFiles(storedIds.map((filename) => ({ filename })))
>>>>>>> Stashed changes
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
