// Staff hierarchy (stored on `admins.role`) and account statuses for `users`.
// Higher rank = more power.
//
// Inviting: Sudo invites Sudo, RST Admin, RST Staff. RST Admin invites RST Admin
// and RST Staff. RST Staff invites nobody.
// Managing (role, disable, resend/revoke invite): a lower role always, and the
// same role only when the actor is the older (more senior) account. So a newer
// Sudo can never disable or demote an older Sudo, and the first Sudo can never
// be removed by anyone.

export const STAFF_ROLES = ['sudo', 'rst_admin', 'rst_staff']

export const RANK = { sudo: 3, rst_admin: 2, rst_staff: 1 }

export const ROLE_LABELS = { sudo: 'Sudo', rst_admin: 'RST Admin', rst_staff: 'RST Staff' }

export const USER_STATUSES = ['applicant', 'employee', 'former_employee']

/** Roles that can invite staff, manage jobs, user statuses and date hired. */
export const MANAGER_ROLES = ['sudo', 'rst_admin']

export const isStaffRole = (role) => STAFF_ROLES.includes(role)

/** Accepts a role string or anything with a `role` (req.auth, a user). */
export const isManager = (subject) => MANAGER_ROLES.includes(typeof subject === 'string' ? subject : subject?.role)

/** Account creation time; falls back to the ObjectId timestamp for old records. */
export function createdTime(account) {
  if (account?.createdAt) return new Date(account.createdAt).getTime()
  const id = String(account?._id || account?.id || '')
  return /^[0-9a-f]{24}$/i.test(id) ? parseInt(id.slice(0, 8), 16) * 1000 : Number.POSITIVE_INFINITY
}

/** Roles the actor may invite, or give to someone they manage. */
export function assignableRoles(actorRole) {
  if (!MANAGER_ROLES.includes(actorRole)) return []
  return STAFF_ROLES.filter((role) => RANK[role] <= RANK[actorRole])
}

/**
 * Whether `actor` may change `target`'s role or status. Both are
 * `{ id|_id, role, createdAt }`. Never yourself; same rank only if you are older.
 */
export function canManage(actor, target) {
  if (!MANAGER_ROLES.includes(actor?.role) || !RANK[target?.role]) return false
  if (String(actor.id || actor._id) === String(target.id || target._id)) return false
  if (RANK[actor.role] > RANK[target.role]) return true
  if (RANK[actor.role] < RANK[target.role]) return false
  return createdTime(actor) < createdTime(target)
}
