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
  pagination,
} from '../utils/input.js'
import { isStaffRole } from '../config/roles.js'
import { isReservedEmail, RESERVED_EMAIL_MESSAGE } from '../config/reservedEmails.js'
import {
  clientPage,
  sendApplicationRejectedEmail,
  sendReapplicationGrantedEmail,
} from '../utils/mailer.js'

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
  const copies = []
  const additionalFiles = []
  let resume
  try {
    if (files.resume) {
      resume = (await copyUpload(files.resume)) || undefined
      if (resume) copies.push({ filename: resume })
    }
    for (const filename of files.additionalFiles) {
      const copy = await copyUpload(filename)
      if (!copy) continue
      additionalFiles.push(copy)
      copies.push({ filename: copy })
    }
    return {
      resume,
      resumeName: files.resumeName,
      additionalFiles,
      additionalFileNames: files.additionalFileNames,
    }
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

  const consent =
    body.consent === true ||
    ['true', 'yes', 'on', '1'].includes(String(body.consent).toLowerCase())
  if (!consent) {
    throw new ApiError(400, 'Please confirm that you agree to the privacy notice before applying.')
  }

  const submittedJobs = Array.isArray(body.jobs)
    ? body.jobs
    : body.jobs
      ? [body.jobs]
      : body.job
        ? [body.job]
        : []
  const jobIds = submittedJobs.map((value) => cleanString(value, 40)).filter(Boolean)
  const roles = []

  if (jobIds.length) {
    if (jobIds.length > MAX_APPLICATIONS_PER_USER) {
      throw new ApiError(400, `You can apply for up to ${MAX_APPLICATIONS_PER_USER} roles at a time.`)
    }
    if (jobIds.some((id) => !mongoose.isValidObjectId(id))) {
      throw new ApiError(400, 'One of the selected roles is invalid.')
    }

    const uniqueJobIds = [...new Set(jobIds)]
    if (uniqueJobIds.length > MAX_APPLICATIONS_PER_USER) {
      throw new ApiError(400, `You can apply for up to ${MAX_APPLICATIONS_PER_USER} roles at a time.`)
    }
    const matches = await Job.find({
      _id: { $in: uniqueJobIds },
      status: 'open',
    }).select('_id title')

    if (matches.length !== uniqueJobIds.length) {
      throw new ApiError(400, 'One or more selected roles are no longer open for applications.')
    }
    for (const match of matches) {
      roles.push({ job: match._id, position: match.title })
    }
  } else {
    const selected = Array.isArray(body.positions) ? body.positions : []
    const roleNames = (selected.length ? selected : [body.position])
      .map((value) => cleanString(value, 120))
      .filter(Boolean)
    const uniqueRoles = [...new Set(roleNames.map(roleKey))]
    if (!uniqueRoles.length) throw new ApiError(400, 'Please choose at least one position to apply for.')
    if (uniqueRoles.length > MAX_APPLICATIONS_PER_USER) {
      throw new ApiError(400, `You can apply for up to ${MAX_APPLICATIONS_PER_USER} roles at a time.`)
    }

    // Public apply also accepts role titles for API and legacy form callers.
    // Duplicate listings are rejected by title instead of creating duplicates.
    for (const key of uniqueRoles) {
      const matches = await Job.find({
        status: 'open',
        title: { $regex: new RegExp(`^${escapeRegex(key)}$`, 'i') },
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
  }

  // Signed-in applicants use their own account; public applicants get a
  // "pending" user record (no password) that their real account can claim later.
  let linkedUser = null
  if (req.auth?.id) {
    linkedUser = await User.findById(req.auth.id)
    if (!linkedUser) throw new ApiError(401, 'Your account could not be found. Please sign in again.')
  }

  let user = linkedUser || await User.findOne({ email })
  if (!linkedUser && user) {
    throw new ApiError(
      409,
      'An account with this email already exists. Sign in first, then apply from your dashboard.'
    )
  }

  // Public applicants may create an account at the same time as applying.
  // This keeps the "track your application" flow working without a separate sign-up page.
  let createdAccount = false
  if (!linkedUser && !user) {
    const wantsAccount = cleanString(body.password, 200).length > 0 || cleanString(body.username, 40).length > 0
    if (wantsAccount) {
      const username = cleanString(body.username, 40).toLowerCase()
      const password = typeof body.password === 'string' ? body.password : ''
      if (!username) throw new ApiError(400, 'Choose a username to create your account.')
      if (String(password).length < 8) throw new ApiError(400, 'Password must be at least 8 characters.')
      if (String(password).length > 72) throw new ApiError(400, 'Password is too long (72 bytes maximum).')

      const usernameTaken = await User.findOne({ username }).select('_id')
      if (usernameTaken) throw new ApiError(409, 'That username is already in use. Choose another one.')

      user = await User.create({
        firstName: cleanString(body.firstName, 80),
        lastName: cleanString(body.lastName, 80),
        username,
        email,
        phone: cleanString(body.phone, 24),
        position: cleanString(body.position, 120),
        password: String(password),
        consentGivenAt: new Date(),
      })
      createdAccount = true
    }
  }

  const existing = user
    ? await Application.find({ user: user._id }).select('job position status reapplication')
    : await Application.find({
        email,
        $or: [{ user: { $exists: false } }, { user: null }],
      }).select('job position status reapplication')

  const reapplicationGrants = []
  for (const role of roles) {
    const sameRole = existing.filter((application) => {
      const sameJob = application.job && String(application.job) === String(role.job)
      return sameJob || roleKey(application.position) === roleKey(role.position)
    })
    if (sameRole.some((application) => application.status !== 'Rejected')) {
      throw new ApiError(409, `You already applied for ${role.position}. Choose another role.`)
    }

    if (sameRole.length) {
      const grant = sameRole.find(
        (application) =>
          application.reapplication?.granted && !application.reapplication.usedAt
      )
      if (!grant) {
        throw new ApiError(409, `You already applied for ${role.position}. Choose another role.`)
      }
      reapplicationGrants.push(grant)
    }
  }

  const activeApplications = existing.filter((application) => application.status !== 'Rejected')
  if (user && roles.length > MAX_APPLICATIONS_PER_USER - activeApplications.length) {
    const remaining = MAX_APPLICATIONS_PER_USER - activeApplications.length
    throw new ApiError(
      409,
      remaining <= 0
        ? `This account has already reached the ${MAX_APPLICATIONS_PER_USER}-application limit.`
        : `You can only add ${remaining} more application${remaining === 1 ? '' : 's'} for this account.`
    )
  }

  const reservedGrants = []
  try {
    for (const grant of reapplicationGrants) {
      const usedAt = new Date()
      const result = await Application.updateOne(
        {
          _id: grant._id,
          status: 'Rejected',
          'reapplication.granted': true,
          'reapplication.usedAt': { $exists: false },
        },
        { $set: { 'reapplication.usedAt': usedAt } }
      )
      if (result.modifiedCount !== 1) {
        throw new ApiError(409, 'This second-chance invitation has already been used.')
      }
      reservedGrants.push({ id: grant._id, usedAt })
    }
  } catch (error) {
    await Promise.all(
      reservedGrants.map(({ id, usedAt }) =>
        Application.updateOne(
          { _id: id, status: 'Rejected', 'reapplication.usedAt': usedAt },
          { $unset: { 'reapplication.usedAt': 1 } }
        )
      )
    )
    throw error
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
  const created = []
  const clonedFiles = []
  let baseFiles
  try {
    baseFiles = await filesFrom(req)
    for (let index = 0; index < roles.length; index += 1) {
      let files = baseFiles
      if (index > 0) {
        files = await copyFiles(baseFiles)
        if (files.resume) clonedFiles.push(files.resume)
        clonedFiles.push(...files.additionalFiles)
      }
      created.push(
        await Application.create({
          ...shared,
          position: roles[index].position,
          job: roles[index].job,
          ...files,
        })
      )
    }
  } catch (error) {
    if (created.length) {
      await Application.deleteMany({ _id: { $in: created.map((item) => item._id) } })
    }
    await removeUploadedFiles(clonedFiles.map((filename) => ({ filename })))
    await Promise.all(
      reservedGrants.map(({ id, usedAt }) =>
        Application.updateOne(
          { _id: id, status: 'Rejected', 'reapplication.usedAt': usedAt },
          { $unset: { 'reapplication.usedAt': 1 } }
        )
      )
    )
    if (createdAccount && user?._id) {
      const hasApplications = await Application.exists({ user: user._id })
      if (!hasApplications) await User.deleteOne({ _id: user._id }).catch(() => {})
    }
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
  const { page, limit, skip } = pagination(req.query, { defaultLimit: 50 })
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

  const [applications, total, totals] = await Promise.all([
    Application.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
    Application.countDocuments(filter),
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ])

  const counts = { All: 0 }
  for (const state of APPLICATION_STATUSES) counts[state] = 0
  for (const row of totals) {
    counts[row._id] = row.count
    counts.All += row.count
  }

  res.json({
    applications: applications.map((application) => application.toJSON()),
    counts,
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  })
}

export async function getApplication(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  res.json(application.toJSON())
}

export async function getApplicationRemarks(req, res) {
  const application = await Application.findById(req.params.id).select('+hrRemarks')
  if (!application) throw new ApiError(404, 'Application not found.')
  const remarks = application.hrRemarks || {}
  res.json({
    text: remarks.text || '',
    byName: remarks.byName || '',
    updatedAt: remarks.updatedAt || null,
  })
}

export async function updateApplicationRemarks(req, res) {
  if (typeof req.body?.text !== 'string') {
    throw new ApiError(400, 'Enter remarks before saving.')
  }
  const application = await Application.findById(req.params.id).select('+hrRemarks')
  if (!application) throw new ApiError(404, 'Application not found.')
  const staff = await actingStaff(req)
  const updatedAt = new Date()
  application.hrRemarks = {
    text: cleanString(req.body.text, 2000),
    by: staff.id,
    byName: staff.name,
    updatedAt,
  }
  await application.save()
  res.json({
    text: application.hrRemarks.text,
    byName: application.hrRemarks.byName,
    updatedAt: application.hrRemarks.updatedAt,
  })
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

  if (application.status === status) {
    return res.json({
      application: application.toJSON(),
      emailSent: false,
      message: `This application is already ${status}.`,
    })
  }

  const staff = await actingStaff(req)
  moveToStage(application, status, staff, req.body.note)
  await application.save()

  let emailSent = null
  let message = `Application moved to ${status}.`
  if (status === 'Rejected') {
    emailSent = true
    try {
      await sendApplicationRejectedEmail({
        to: application.email,
        firstName: application.firstName,
        position: application.position,
        dashboardUrl: application.user
          ? clientPage(`/user/${application.user}/index#application`)
          : undefined,
      })
      message = application.user
        ? 'Application rejected. The applicant was notified by email and in the portal.'
        : 'Application rejected. The applicant was notified by email.'
    } catch (error) {
      emailSent = false
      console.error(`Application-rejected email failed: ${error.message}`)
      message = application.user
        ? 'Application rejected. The applicant can see the update in the portal, but the email could not be sent.'
        : 'Application rejected, but the notification email could not be sent.'
    }
  }

  res.json({ application: application.toJSON(), emailSent, message })
}

export async function grantApplicationReapplication(req, res) {
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')
  if (application.status !== 'Rejected') {
    throw new ApiError(400, 'A second chance can only be granted to a rejected application.')
  }
  if (application.reapplication?.granted) {
    throw new ApiError(409, 'A second chance has already been granted for this application.')
  }
  if (!application.job || !(await Job.exists({ _id: application.job, status: 'open' }))) {
    throw new ApiError(400, 'This role is no longer open. Reopen the role before granting another chance.')
  }

  const staff = await actingStaff(req)
  const reapplicationAt = new Date()
  const grantedApplication = await Application.findOneAndUpdate(
    {
      _id: application._id,
      status: 'Rejected',
      'reapplication.granted': { $ne: true },
    },
    {
      $set: {
        'reapplication.granted': true,
        'reapplication.by': staff.id,
        'reapplication.byName': staff.name,
        'reapplication.at': reapplicationAt,
      },
    },
    { new: true, runValidators: true }
  )
  if (!grantedApplication) {
    throw new ApiError(409, 'A second chance has already been granted or the application has changed.')
  }

  const jobId = String(grantedApplication.job)
  const applyUrl = grantedApplication.user
    ? clientPage(`/user/${grantedApplication.user}/apply?job=${encodeURIComponent(jobId)}`)
    : clientPage(`/apply?job=${encodeURIComponent(jobId)}`)
  let emailSent = true
  try {
    await sendReapplicationGrantedEmail({
      to: grantedApplication.email,
      firstName: grantedApplication.firstName,
      position: grantedApplication.position,
      applyUrl,
    })
  } catch (error) {
    emailSent = false
    console.error(`Reapplication invitation email failed: ${error.message}`)
  }

  res.json({
    application: grantedApplication.toJSON(),
    emailSent,
    message: emailSent
      ? grantedApplication.user
        ? 'Second chance granted. The applicant was notified by email and in the portal.'
        : 'Second chance granted. The applicant was notified by email.'
      : grantedApplication.user
        ? 'Second chance granted. The applicant can see the invitation in the portal, but the email could not be sent.'
        : 'Second chance granted, but the notification email could not be sent.',
  })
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
  const application = await Application.findById(req.params.id)
  if (!application) throw new ApiError(404, 'Application not found.')

  const current = APPLICATION_PIPELINE.indexOf(application.status)
  if (current === -1) {
    throw new ApiError(400, `This application cannot proceed from ${application.status}.`)
  }
  if (current === APPLICATION_PIPELINE.length - 1) {
    throw new ApiError(400, 'This application is already at the final hiring stage.')
  }

  const nextStatus = APPLICATION_PIPELINE[current + 1]
  const requestedStatus = cleanString(req.body.status, 40)
  const status = requestedStatus || nextStatus
  if (status !== nextStatus) {
    throw new ApiError(
      400,
      `This application can only proceed to ${nextStatus} from ${application.status}.`
    )
  }

  const note = cleanString(req.body.note, 2000)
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
  const filename = application.additionalFiles?.[index]
  if (!Number.isInteger(index) || index < 0 || !filename) {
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
  const filename = application.additionalFiles?.[index]
  if (!Number.isInteger(index) || index < 0 || !filename) {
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

  // multer.array() puts files directly in req.files; fields() uses named keys.
  const files = Array.isArray(req.files) ? req.files : req.files?.documents || []
  const total = (application.additionalFiles?.length || 0) + files.length
  if (!files.length) throw new ApiError(400, 'Choose at least one file to upload.')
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
  try {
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
    status: 'open',
    title: { $regex: new RegExp(`^${escapeRegex(position)}$`, 'i') },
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
