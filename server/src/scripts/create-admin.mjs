// Creates the Sudo account from ADMIN_* in server/.env, or makes an existing one Sudo.
//   npm run create-admin --prefix server                     -> create / ensure Sudo
//   npm run create-admin --prefix server -- --reset-password -> also set ADMIN_PASSWORD
import { connectDB, disconnectDB } from '../config/db.js'
import { ensureSudo, migrateAccounts } from '../config/bootstrap.js'

const resetPassword = process.argv.includes('--reset-password')

try {
  await connectDB()
  await migrateAccounts()
  const result = await ensureSudo({ resetPassword })
  const messages = {
    created: `Sudo account created: ${result.username}`,
    ensured: `Sudo account ready: ${result.username} (password unchanged; use --reset-password to set it from .env)`,
    'password-reset': `Sudo account ready: ${result.username} (password set from ADMIN_PASSWORD; other sessions signed out)`,
    skipped: 'Nothing done: set ADMIN_USERNAME, ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters with a letter and a number) in server/.env.',
  }
  console.log(messages[result.action])
} catch (error) {
  console.error(`create-admin failed: ${error.message}`)
  process.exitCode = 1
} finally {
  await disconnectDB()
}
