import { env } from './env.js'
import { Admin } from '../models/Admin.js'
import { User } from '../models/User.js'
import { passwordProblem } from '../utils/secureToken.js'

// Values that have shipped in docs/examples or are trivial to guess. They can
// never be used for the Sudo account in production.
const EXAMPLE_PASSWORDS = new Set(['changeme!2026', 'changeme', 'password', 'admin', 'admin123'])

function sudoPasswordProblem(password) {
  const problem = passwordProblem(password)
  if (problem) return problem
  if (EXAMPLE_PASSWORDS.has(String(password).toLowerCase())) {
    return 'This is an example password. Choose a unique one.'
  }
  return ''
}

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
 * Makes sure a Sudo account exists.
 * Normal startup only creates the first Sudo; it never promotes an existing
 * account or resets a password, so an invited/renamed account can't take over.
 * With resetPassword=true (create-admin script) it promotes/sets ADMIN_PASSWORD.
 */
export async function ensureSudo({ resetPassword = false } = {}) {
  const { username, email, password, firstName, lastName } = env.admin
  if (!username || !email) return { action: 'skipped' }

  const sudo = await Admin.findOne({ role: 'sudo' }).select('+password')
  const matching = sudo || (await Admin.findOne({ $or: [{ email }, { username }] }).select('+password'))

  if (!resetPassword) {
    if (sudo) return { action: 'skipped', username: sudo.username }
    if (matching) {
      if (matching.status === 'invited') {
        throw new Error(
          `ADMIN_USERNAME/ADMIN_EMAIL match a pending invitation (${matching.email}). ` +
            'Revoke it or choose different ADMIN_* values before starting the server.'
        )
      }
      // First boot after an upgrade: promote the configured account, password untouched.
      matching.role = 'sudo'
      matching.status = 'active'
      await matching.save()
      return { action: 'ensured', username: matching.username }
    }
  }

  const problem = sudoPasswordProblem(password)
  if (problem) {
    const message =
      `ADMIN_PASSWORD: ${problem} ` +
      'Set a strong ADMIN_PASSWORD (10+ characters with a letter and a number) to create the Sudo account.'
    // Production must never fall back to an example or missing password.
    if (env.isProduction) throw new Error(message)
    // In development, skip creation when nothing was configured; warn otherwise.
    if (!password) {
      console.warn(
        'No Sudo account created: ADMIN_PASSWORD is empty. Set a strong password in server/.env and restart.'
      )
      return { action: 'skipped' }
    }
    console.warn(`WARNING: ${message}`)
  }

  if (matching) {
    matching.role = 'sudo'
    matching.status = 'active'
    matching.password = password
    matching.passwordChangedAt = new Date()
    matching.tokenVersion = (matching.tokenVersion || 0) + 1
    await matching.save()
    return { action: 'password-reset', username: matching.username }
  }

  await Admin.create({ firstName, lastName, username, email, password, role: 'sudo', status: 'active' })
  return { action: 'created', username }
}
