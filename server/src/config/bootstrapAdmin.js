import { Admin } from '../models/Admin.js';
import { env } from './env.js';

/*
 * Creates the HR account from ADMIN_* environment variables once the database
 * is connected. This makes setup a config-only step: set the variables in
 * server/.env and start the server. Existing accounts are never overwritten
 * unless ADMIN_RESET_PASSWORD=true (development only).
 */
export async function bootstrapAdmin() {
  if (!env.bootstrapAdmin || !env.adminAccount) {
    console.warn('[admin] No ADMIN_* credentials configured; run `npm run create-admin` to add an HR account.');
    return null;
  }

  const { username, email, password, firstName, lastName } = env.adminAccount;

  const existing = await Admin.findOne({ $or: [{ username }, { email }] });
  if (existing) {
    if (env.resetBootstrapPassword) {
      existing.password = password;
      await existing.save();
      console.log(`[admin] Password reset for "${existing.username}" from server/.env.`);
    }
    return existing;
  }

  try {
    const admin = await Admin.create({
      firstName,
      lastName,
      username,
      email,
      password,
      department: 'HR',
      role: 'admin',
    });
    console.log(`[admin] HR account "${username}" created from server/.env.`);
    return admin;
  } catch (error) {
    // Another process may have created the same account at the same time.
    if (error.code === 11000) return Admin.findOne({ $or: [{ username }, { email }] });
    throw error;
  }
}
