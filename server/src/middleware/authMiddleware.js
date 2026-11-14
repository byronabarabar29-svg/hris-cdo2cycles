import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getLocalAdminUser, LOCAL_ADMIN_ID } from '../config/localAdmin.js';
import { User } from '../models/User.js';
import { isDatabaseReady, sendDatabaseUnavailable } from './requireDatabase.js';

/**
 * Requires a valid `Authorization: Bearer <access token>` header.
 * Attaches the matching user document to `req.user`.
 */
export async function verifyAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }

  try {
    const payload = jwt.verify(token, env.jwtAccessSecret);

    // Dev-only local admin (null unless explicitly enabled outside production).
    if (payload.sub === LOCAL_ADMIN_ID) {
      const localAdmin = getLocalAdminUser();
      if (!localAdmin) {
        return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' });
      }
      req.user = localAdmin;
      return next();
    }

    if (!isDatabaseReady()) return sendDatabaseUnavailable(res);

    const user = await User.findById(payload.sub);

    if (!user) {
      return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: 'Your session expired. Please sign in again.' });
  }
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
