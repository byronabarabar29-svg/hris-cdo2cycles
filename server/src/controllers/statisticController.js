import { Application } from '../models/Application.js'
import { cleanString } from '../utils/input.js'

const PERIOD_MONTHS = { '1m': 1, '3m': 3, '6m': 6 }
const PERIOD_LABELS = {
  '1m': 'This month',
  '3m': 'Last 3 months',
  '6m': 'Last 6 months',
}
const DAY_MS = 24 * 60 * 60 * 1000

const startOfMonth = (date, offset = 0) =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1))

const startOfWeek = (value) => {
  const date = new Date(value)
  const day = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() - day + 1)
  return date
}

const dayKey = (value) => new Date(value).toISOString().slice(0, 10)

// A stage is "reached" if it is the current status or appears in the history,
// so a hired applicant still counts as having applied and interviewed.
const reached = (application, statuses) => {
  const seen = new Set([application.status])
  for (const entry of application.timeline || []) seen.add(entry.status)
  return statuses.some((status) => seen.has(status))
}

const hiredDate = (application) => {
  const entry = [...(application.timeline || [])].reverse().find((item) => item.status === 'Hired')
  if (entry?.at) return new Date(entry.at)
  return application.status === 'Hired' && application.updatedAt
    ? new Date(application.updatedAt)
    : null
}

const buildWeekly = (applications, from, now) => {
  const weeks = new Map()
  const cursor = startOfWeek(from)
  const lastWeek = startOfWeek(now)

  while (cursor <= lastWeek) {
    weeks.set(dayKey(cursor), { week: dayKey(cursor), count: 0 })
    cursor.setUTCDate(cursor.getUTCDate() + 7)
  }

  for (const application of applications) {
    const key = dayKey(startOfWeek(application.createdAt))
    const week = weeks.get(key)
    if (week) week.count += 1
  }

  return [...weeks.values()].slice(-6)
}

export async function getStatistics(req, res) {
  const requested = cleanString(req.query.period, 4).toLowerCase()
  const period = Object.hasOwn(PERIOD_MONTHS, requested) ? requested : '6m'
  const now = new Date()
  const from = startOfMonth(now, -(PERIOD_MONTHS[period] - 1))

  // Only aggregate fields are read; no applicant names or contact details leave
  // the database for this endpoint.
  const applications = await Application.find({
    createdAt: { $gte: from, $lte: now },
  })
    .select('position status createdAt updatedAt timeline')
    .lean()

  const applied = applications.length
  const reviewed = applications.filter((item) =>
    reached(item, ['In review', 'Interview', 'Offer', 'Hired', 'Rejected'])
  ).length
  const interviewed = applications.filter((item) =>
    reached(item, ['Interview', 'Offer', 'Hired'])
  ).length
  const hired = applications.filter((item) => reached(item, ['Hired'])).length
  const offers = applications.filter((item) => reached(item, ['Offer', 'Hired'])).length

  let hireDays = 0
  let hireCount = 0
  for (const application of applications) {
    const finished = hiredDate(application)
    if (!finished) continue
    hireDays += Math.max(0, (finished - new Date(application.createdAt)) / DAY_MS)
    hireCount += 1
  }

  const monthStart = startOfMonth(now)
  const previousMonthStart = startOfMonth(now, -1)
  const applicationsThisMonth = applications.filter(
    (item) => new Date(item.createdAt) >= monthStart
  ).length
  const previousMonthApplications = await Application.countDocuments({
    createdAt: { $gte: previousMonthStart, $lt: monthStart },
  })

  const byJob = new Map()
  for (const application of applications) {
    const title = application.position || 'Unspecified'
    if (!byJob.has(title)) {
      byJob.set(title, { job: title, applied: 0, reviewed: 0, interviewed: 0, hired: 0 })
    }
    const row = byJob.get(title)
    row.applied += 1
    if (reached(application, ['In review', 'Interview', 'Offer', 'Hired', 'Rejected'])) {
      row.reviewed += 1
    }
    if (reached(application, ['Interview', 'Offer', 'Hired'])) row.interviewed += 1
    if (reached(application, ['Hired'])) row.hired += 1
  }

  const percent = (count) => (applied ? Math.round((count / applied) * 100) : 0)
  const funnel = [
    { stage: 'Applied', count: applied, pct: percent(applied) },
    { stage: 'Reviewed', count: reviewed, pct: percent(reviewed) },
    { stage: 'Interviewed', count: interviewed, pct: percent(interviewed) },
    { stage: 'Hired', count: hired, pct: percent(hired) },
  ]

  res.json({
    period,
    periodLabel: PERIOD_LABELS[period],
    generatedAt: now.toISOString(),
    kpis: {
      avgTimeToHire: hireCount ? Math.round(hireDays / hireCount) : null,
      offers,
      hired,
      offerAcceptance: offers ? Math.round((hired / offers) * 100) : null,
      applicationsThisMonth,
      previousMonthApplications,
      applicationChange: previousMonthApplications
        ? Math.round(((applicationsThisMonth - previousMonthApplications) / previousMonthApplications) * 100)
        : null,
    },
    funnel,
    weekly: buildWeekly(applications, from, now),
    perJob: [...byJob.values()].sort((a, b) => b.applied - a.applied).slice(0, 6),
  })
}
