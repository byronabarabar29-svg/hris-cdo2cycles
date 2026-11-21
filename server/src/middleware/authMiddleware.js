import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getLocalAdminUser, LOCAL_ADMIN_ID } from '../config/localAdmin.js';
import { Admin } from '../models/Admin.js';
import { User } from '../models/User.js';
import { isDatabaseReady, sendDatabaseUnavailable } from './requireDatabase.js';

function bearerToken(req) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

async function accountFromPayload(payload) {
  if (payload.sub === LOCAL_ADMIN_ID) return getLocalAdminUser();

  // The token records which collection it came from; old tokens are looked up
  // in users first and then admins.
  if (payload.accountType === 'admin') return Admin.findById(payload.sub);
  if (payload.accountType === 'user') return User.findById(payload.sub);
  return (await User.findById(payload.sub)) || (await Admin.findById(payload.sub));
}

function accountIsUsable(user) {
  return Boolean(user) && !(user.role === 'admin' && user.isActive === false);
}

/**
 * Requires a valid `Authorization: Bearer <access token>` header.
 * Attaches the matching account to `req.user`.
 */
export async function verifyAuth(req, res, next) {
  const token = bearerToken(req);
  if (!token) return res.status(401).json({ message: 'Please sign in to continue.' });

  try {
    const payload = jwt.verify(token, env.jwtAccessSecret);

    if (payload.sub !== LOCAL_ADMIN_ID && !isDatabaseReady()) return sendDatabaseUnavailable(res);

    const user = await accountFromPayload(payload);
    if (!accountIsUsable(user)) {
      return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: 'Your session expired. Please sign in again.' });
  }
}

/**
 * Like verifyAuth, but public routes may continue without a session. Used by
 * the application form so a signed-in applicant is linked to their application.
 */
export async function optionalAuth(req, res, next) {
  const token = bearerToken(req);
  if (!token) return next();

  try {
    const payload = jwt.verify(token, env.jwtAccessSecret);
    if (payload.sub === LOCAL_ADMIN_ID || isDatabaseReady()) {
      const user = await accountFromPayload(payload);
      if (accountIsUsable(user)) req.user = user;
    }
  } catch {
    // An expired or invalid token simply means "apply as a guest".
  }

  return next();
}

/**
 * Must run after `verifyAuth`. Allows only the listed roles.
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Please sign in to continue.' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to do that.' });
    }

    return next();
  };
}
