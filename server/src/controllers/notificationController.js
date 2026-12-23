import { Admin } from '../models/Admin.js'
import { Application } from '../models/Application.js'
import { ExamAttempt } from '../models/ExamAttempt.js'
import { Job } from '../models/Job.js'
import { isManager } from '../config/roles.js'

const DAY = 24 * 60 * 60 * 1000
const WINDOW_DAYS = 14
const NO_APPLICANT_DAYS = 7 // same rule as the dashboard's "Jobs need applicants"
const MAX_ITEMS = 30
// Stages worth a bell; "New" is covered by the "applied" item and "In review" is routine.
const STAGES = {
  Interview: { kind: 'Interview', verb: 'moved to Interview' },
  'Background checking': { kind: 'Background checking', verb: 'moved to Background checking' },
  Requirements: { kind: 'Requirements', verb: 'moved to Requirements' },
  Offer: { kind: 'Offer', verb: 'received an offer' },
  Hired: { kind: 'Hired', verb: 'was marked Hired' },
  Rejected: { kind: 'Rejected', verb: 'was marked Rejected' },
}

const nameOf = (person) => [person.firstName, person.lastName].filter(Boolean).join(' ')

/**
 * Notifications are derived from existing records, newest first; nothing is
 * stored per notification. Text uses name and position only (no contact data).
 * Job and staff items are for managers, who are the ones who can act on them.
 */
async function buildNotifications(auth) {
  const manager = isManager(auth)
  const now = Date.now()
  const since = new Date(now - WINDOW_DAYS * DAY)
  const items = []

  const [created, changed, exams] = await Promise.all([
    Application.find({ createdAt: { $gte: since } })
      .sort({ createdAt: -1 })
      .limit(MAX_ITEMS)
      .select('firstName lastName position createdAt')
      .lean(),
    Application.find({ timeline: { $elemMatch: { at: { $gte: since }, status: { $in: Object.keys(STAGES) } } } })
      .sort({ updatedAt: -1 })
      .limit(MAX_ITEMS)
      .select('firstName lastName position timeline')
      .lean(),
    ExamAttempt.find({ submittedAt: { $gte: since } })
      .sort({ submittedAt: -1 })
      .limit(MAX_ITEMS)
      .populate({ path: 'application', select: 'firstName lastName position' })
      .lean(),
  ])

  for (const item of created) {
    items.push({
      id: `application:${item._id}`,
      type: 'application',
      kind: 'New application',
      text: `${nameOf(item)} applied for ${item.position}.`,
      at: item.createdAt,
      to: `/admin/applications/${item._id}`,
    })
  }

  for (const item of changed) {
    for (const entry of item.timeline || []) {
      const stage = STAGES[entry.status]
      if (!stage || !entry.at || entry.at < since) continue
      items.push({
        id: `status:${item._id}:${entry._id}`,
        type: 'status',
        kind: stage.kind,
        text: `${nameOf(item)} ${stage.verb} for ${item.position}.`,
        at: entry.at,
        to: `/admin/applications/${item._id}`,
      })
    }
  }

  for (const attempt of exams) {
    const item = attempt.application
    if (!manager || !item || !attempt.submittedAt) continue
    const step = attempt.step === 'legacy' ? 'role' : (attempt.step || 'role')
    // General + IQ results are submitted for HR review only after the IQ exam is taken.
    if (step === 'general') continue
    const stepLabel = { general: 'General', iq: 'IQ', role: 'Role-based' }[step] || 'Role-based'
    const text = step === 'iq'
      ? `${nameOf(item)} completed the General and IQ exams for ${item.position}. Review the results to decide Role-based exam access.`
      : `${nameOf(item)} completed the ${stepLabel} exam for ${item.position}.`
    items.push({
      id: `exam:${attempt._id}`,
      type: 'exam',
      kind: step === 'iq' ? 'General + IQ exams' : `${stepLabel} exam`,
      text,
      at: attempt.submittedAt,
      to: `/admin/exams?attempt=${attempt._id}`,
    })
  }

  if (manager) {
    const stale = new Date(now - NO_APPLICANT_DAYS * DAY)
    const [openJobs, joined] = await Promise.all([
      Job.find({ status: 'open', createdAt: { $lte: stale } })
        .sort({ createdAt: -1 })
        .limit(MAX_ITEMS)
        .select('title createdAt')
        .lean(),
      Admin.find({ status: 'active', createdAt: { $gte: since }, passwordChangedAt: { $exists: true }, _id: { $ne: auth.id } })
        .select('firstName lastName role passwordChangedAt')
        .limit(MAX_ITEMS)
        .lean(),
    ])

    if (openJobs.length) {
      const withApplicants = new Set(
        (await Application.distinct('job', { job: { $in: openJobs.map((job) => job._id) } })).map(String)
      )
      for (const job of openJobs) {
        if (withApplicants.has(String(job._id))) continue
        items.push({
          id: `job:${job._id}`,
          type: 'job',
          kind: 'Job needs applicants',
          text: `${job.title} has been open for ${NO_APPLICANT_DAYS}+ days with no applicants.`,
          at: new Date(job.createdAt.getTime() + NO_APPLICANT_DAYS * DAY),
          to: '/admin/jobs',
        })
      }
    }

    for (const admin of joined) {
      items.push({
        id: `staff:${admin._id}`,
        type: 'staff',
        kind: 'New staff',
        text: `${nameOf(admin)} accepted their invitation.`,
        at: admin.passwordChangedAt,
        to: `/admin/staff?highlight=${admin._id}`,
      })
    }
  }

  items.sort((a, b) => b.at - a.at)
  return items.slice(0, MAX_ITEMS)
}

/** Unread = newer than the last "mark all read"; a staff member who never marked starts from their account's creation. */
async function withUnread(auth) {
  const [items, me] = await Promise.all([
    buildNotifications(auth),
    Admin.findById(auth.id).select('createdAt notificationsReadAt').lean(),
  ])
  const readAt = (me?.notificationsReadAt || me?.createdAt || new Date(0)).getTime()
  const marked = items.map((item) => ({ ...item, unread: item.at.getTime() > readAt }))
  return { items: marked, unread: marked.filter((item) => item.unread).length }
}

export async function listNotifications(req, res) {
  res.json(await withUnread(req.auth))
}

export async function notificationSummary(req, res) {
  const { unread } = await withUnread(req.auth)
  res.json({ unread })
}

export async function markNotificationsRead(req, res) {
  await Admin.updateOne({ _id: req.auth.id }, { $set: { notificationsReadAt: new Date() } })
  res.json({ unread: 0 })
}
