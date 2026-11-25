import { Admin } from '../models/Admin.js'
import { Application } from '../models/Application.js'
import { User } from '../models/User.js'
import { isManager } from '../config/roles.js'
import { cleanString, escapeRegex } from '../utils/input.js'

const PER_GROUP = 5
const MAX_TERMS = 4

/** Every typed word must appear in one of the given name fields ("juan cruz" finds Juan Dela Cruz). */
function nameFilter(q, fields) {
  const terms = q.split(/\s+/).filter(Boolean).slice(0, MAX_TERMS)
  return {
    $and: terms.map((term) => {
      const pattern = new RegExp(escapeRegex(term), 'i')
      return { $or: fields.map((field) => ({ [field]: pattern })) }
    }),
  }
}

const fullName = (person) => [person.firstName, person.lastName].filter(Boolean).join(' ')

/**
 * GET /api/search/people?q=
 * Type-ahead over applicants, employees and (managers only) staff names.
 * Matches names only, never email or phone, and returns only what a result row needs.
 */
export async function searchPeople(req, res) {
  const manager = isManager(req.auth)
  const q = cleanString(req.query.q, 80)
  const result = { applicants: [], employees: [], ...(manager ? { staff: [] } : {}) }
  if (q.length < 2) return res.json(result)

  const [applications, users, admins] = await Promise.all([
    Application.find(nameFilter(q, ['firstName', 'lastName']))
      .sort({ createdAt: -1 })
      .limit(PER_GROUP * 4)
      .select('firstName lastName position status user')
      .lean(),
    User.find(nameFilter(q, ['firstName', 'lastName']))
      .sort({ createdAt: -1 })
      .limit(PER_GROUP * 4)
      .select('firstName lastName status')
      .lean(),
    manager
      ? Admin.find({ status: 'active', ...nameFilter(q, ['firstName', 'middleName', 'lastName']) })
          .sort({ createdAt: 1 })
          .limit(PER_GROUP)
          .select('firstName lastName role avatar')
          .lean()
      : [],
  ])

  // An applicant who has since been hired shows under Employees, not twice.
  const linkedIds = applications.map((item) => item.user).filter(Boolean)
  const linkedUsers = linkedIds.length
    ? await User.find({ _id: { $in: linkedIds } }).select('status').lean()
    : []
  const statusOfUser = new Map(linkedUsers.map((user) => [String(user._id), user.status]))

  const seen = new Set()
  for (const item of applications) {
    const key = item.user ? String(item.user) : String(item._id)
    const status = item.user ? statusOfUser.get(key) : 'applicant'
    if (status && status !== 'applicant') continue
    if (seen.has(key)) continue
    seen.add(key)
    result.applicants.push({
      id: String(item._id),
      name: fullName(item),
      position: item.position,
      status: item.status,
      applicationId: String(item._id),
    })
    if (result.applicants.length === PER_GROUP) break
  }

  const people = users.filter((user) => user.status === 'employee' || user.status === 'former_employee').slice(0, PER_GROUP)
  if (people.length) {
    const latest = await Application.find({ user: { $in: people.map((user) => user._id) } })
      .sort({ createdAt: -1 })
      .select('user position')
      .lean()
    const byUser = new Map()
    for (const application of latest) if (!byUser.has(String(application.user))) byUser.set(String(application.user), application)
    result.employees = people.map((user) => {
      const application = byUser.get(String(user._id))
      return {
        id: String(user._id),
        name: fullName(user),
        status: user.status,
        position: application?.position || '',
        applicationId: application ? String(application._id) : null,
      }
    })
  }

  if (manager) {
    result.staff = admins.map((admin) => ({
      id: String(admin._id),
      name: fullName(admin),
      role: admin.role,
      avatar: admin.avatar,
    }))
  }

  res.json(result)
}
