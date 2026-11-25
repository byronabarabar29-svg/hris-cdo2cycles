import { env } from './env.js'
import { Admin } from '../models/Admin.js'
import { User } from '../models/User.js'

/** Idempotent data upgrades for accounts created before the role hierarchy existed. */
export async function migrateAccounts() {
  const staff = await Admin.updateMany(
    { role: { $exists: false } },
    { $set: { role: 'rst_admin', status: 'active', tokenVersion: 0 } }
  )
  const users = await User.updateMany({ status: { $exists: false } }, { $set: { status: 'applicant' } })
  if (staff.modifiedCount) console.log(`Upgraded ${staff.modifiedCount} HR account(s) to RST Admin.`)
  if (users.modifiedCount) console.log(`Set status "applicant" on ${users.modifiedCount} user(s).`)
}

/**
 * Makes sure the ADMIN_* account exists and is an active Sudo.
 * With resetPassword=true it also sets ADMIN_PASSWORD (used by the create-admin script);
 * normal startup never touches an existing password.
 */
export async function ensureSudo({ resetPassword = false } = {}) {
  const { username, email, password, firstName, lastName } = env.admin
  if (!username || !email) return { action: 'skipped' }

  const existing = await Admin.findOne({ $or: [{ email }, { username }] }).select('+password')
  if (existing) {
    existing.role = 'sudo'
    existing.status = 'active'
    if (resetPassword) {
      if (password.length < 8) throw new Error('ADMIN_PASSWORD must be at least 8 characters.')
      existing.password = password
      existing.passwordChangedAt = new Date()
      existing.tokenVersion = (existing.tokenVersion || 0) + 1
    }
    if (existing.isModified()) await existing.save()
    return { action: resetPassword ? 'password-reset' : 'ensured', username: existing.username }
  }

  if (password.length < 8) return { action: 'skipped' }
  await Admin.create({ firstName, lastName, username, email, password, role: 'sudo', status: 'active' })
  return { action: 'created', username }
}
