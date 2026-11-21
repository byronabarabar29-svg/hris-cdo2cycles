import crypto from 'node:crypto';
import { env } from './env.js';

/*
 * Development-only admin identity backed by ADMIN_* in server/.env, so the HR
 * portal can be used before MongoDB is running. `env.localAdmin` is null unless
 * LOCAL_ADMIN_LOGIN=true and NODE_ENV is not production, so every helper here
 * is a no-op in production.
 */
export const LOCAL_ADMIN_ID = 'local-admin';

const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();

// Hashing both sides first gives equal-length buffers, so timingSafeEqual never
// throws and the comparison time does not leak the secret's length.
const safeEqual = (a, b) => crypto.timingSafeEqual(digest(a), digest(b));

export function isLocalAdminEnabled() {
  return Boolean(env.localAdmin);
}

// The Vite dev proxy connects from loopback. Requiring it means a deployment
// that forgets NODE_ENV=production still cannot be signed into remotely with
// the default password. Uses the socket address, not X-Forwarded-For.
function isLoopback(req) {
  const address = req?.socket?.remoteAddress || '';
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

export function matchesLocalAdmin(req, identifier, password) {
  const admin = env.localAdmin;
  if (!admin || !isLoopback(req)) return false;

  const id = String(identifier || '').trim().toLowerCase();
  // Evaluate both checks so timing does not reveal which one failed.
  const idOk = (id === admin.username) || (admin.email !== '' && id === admin.email);
  const passwordOk = safeEqual(password, admin.password);
  return idOk && passwordOk;
}

/** Plain object shaped like a User document for `req.user` and JSON responses. */
export function getLocalAdminUser() {
  const admin = env.localAdmin;
  if (!admin) return null;

  return {
    id: LOCAL_ADMIN_ID,
    _id: LOCAL_ADMIN_ID,
    firstName: admin.firstName,
    lastName: admin.lastName,
    username: admin.username,
    email: admin.email,
    role: 'admin',
    accountType: 'admin',
    isLocalAdmin: true,
  };
}
