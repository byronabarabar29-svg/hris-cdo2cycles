import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  getLocalAdminUser,
  LOCAL_ADMIN_ID,
  matchesLocalAdmin,
} from '../config/localAdmin.js';
import { User } from '../models/User.js';
import { isDatabaseReady, sendDatabaseUnavailable } from '../middleware/requireDatabase.js';
import { removeUploadedFiles, toStoredPath } from '../middleware/upload.js';

const REFRESH_COOKIE = 'refreshToken';
// Compared against when an account does not exist, so response time does not
// reveal whether a username or email is registered.
const TIMING_GUARD_HASH = bcrypt.hashSync('cdo2cycles-timing-guard', 12);
const USERNAME_PATTERN = /^[a-z0-9._-]{3,40}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+()0-9\s-]{7,24}$/;
const MAX_PASSWORD_BYTES = 72;

function trimmed(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function ttlToMs(ttl) {
  const match = /^(\d+)\s*([smhd])$/.exec(ttl);
  if (!match) return 7 * 24 * 60 * 60 * 1000;

  const unit = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2]];
  return Number(match[1]) * unit;
}

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtAccessSecret, {
    expiresIn: env.accessTokenTtl,
  });
}

// `tv` ties a refresh token to User.tokenVersion; logout bumps the version so
// stolen or old refresh tokens stop working.
function signRefreshToken(user) {
  return jwt.sign({ sub: user.id, tv: user.tokenVersion ?? 0 }, env.jwtRefreshSecret, {
    expiresIn: env.refreshTokenTtl,
  });
}

function refreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/api/auth',
    maxAge: ttlToMs(env.refreshTokenTtl),
  };
}

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, refreshCookieOptions());
}

function clearRefreshCookie(res) {
  const { maxAge, ...options } = refreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE, options);
}

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;

  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      const value = rest.join('=');
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }

  return null;
}

function issueSession(res, user) {
  setRefreshCookie(res, signRefreshToken(user));
  return signAccessToken(user);
}

async function rejectWithCleanup(req, res, status, message) {
  await removeUploadedFiles(req.files);
  return res.status(status).json({ message });
}

/**
 * Public applicant registration. The account is created from the same details
 * as the job application form, so a successful application also gives the
 * applicant a way to sign in.
 */
export async function register(req, res, next) {
  try {
    const firstName = trimmed(req.body?.firstName);
    const lastName = trimmed(req.body?.lastName);
    const username = trimmed(req.body?.username).toLowerCase();
    const email = trimmed(req.body?.email).toLowerCase();
    const phone = trimmed(req.body?.phone);
    const position = trimmed(req.body?.position);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const consent = req.body?.consent;

    const missing = [];
    if (!firstName) missing.push('first name');
    if (!lastName) missing.push('last name');
    if (!username) missing.push('username');
    if (!email) missing.push('email');
    if (!password) missing.push('password');

    if (missing.length) {
      return rejectWithCleanup(req, res, 400, `Please fill in: ${missing.join(', ')}.`);
    }

    if (!USERNAME_PATTERN.test(username)) {
      return rejectWithCleanup(
        req,
        res,
        400,
        'Username must be 3–40 characters and use only letters, numbers, dots, dashes or underscores.'
      );
    }

    if (!EMAIL_PATTERN.test(email)) {
      return rejectWithCleanup(req, res, 400, 'Enter a valid email address, like you@example.com.');
    }

    if (phone && !PHONE_PATTERN.test(phone)) {
      return rejectWithCleanup(
        req,
        res,
        400,
        'Enter a valid mobile number, like 0917 123 4567.'
      );
    }

    // bcrypt only uses the first 72 bytes, so longer passwords would be
    // silently truncated; reject them instead.
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
      return rejectWithCleanup(req, res, 400, 'Password must be 8–72 characters long.');
    }

    if (!(consent === true || consent === 'true' || consent === 'yes' || consent === 'on')) {
      return rejectWithCleanup(
        req,
        res,
        400,
        'Please agree to the privacy notice before sending your application.'
      );
    }

    const existing = await User.findOne({
      $or: [{ username }, { email }],
    });

    if (existing) {
      // One generic answer for both fields so this public endpoint cannot be
      // used to check whether a username or email is registered (login does
      // the same). The unique indexes remain the real guard.
      return rejectWithCleanup(
        req,
        res,
        409,
        'We could not create that account. Try a different username or email, or sign in if you already applied.'
      );
    }

    const resume = req.files?.resume?.[0];
    const additionalFiles = req.files?.additionalFiles || [];

    const user = await User.create({
      firstName,
      lastName,
      username,
      email,
      phone,
      password,
      position,
      role: 'applicant',
      resume: resume ? toStoredPath(resume.path) : undefined,
      additionalFiles: additionalFiles.map((file) => toStoredPath(file.path)),
      consentGivenAt: new Date(),
    });

    const accessToken = issueSession(res, user);
    return res.status(201).json({ user, accessToken });
  } catch (error) {
    await removeUploadedFiles(req.files);
    return next(error);
  }
}

export async function login(req, res) {
  const identifier =
    trimmed(req.body?.identifier) || trimmed(req.body?.username) || trimmed(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!identifier || !password) {
    return res.status(400).json({ message: 'Enter your username or email and password.' });
  }

  // Dev-only env admin, checked first so it works while MongoDB is down.
  if (matchesLocalAdmin(req, identifier, password)) {
    const localAdmin = getLocalAdminUser();
    const accessToken = issueSession(res, localAdmin);
    return res.json({ user: localAdmin, accessToken });
  }

  if (!isDatabaseReady()) return sendDatabaseUnavailable(res);

  const user = await User.findOne({
    $or: [{ username: identifier.toLowerCase() }, { email: identifier.toLowerCase() }],
  }).select('+password +tokenVersion');

  // Same message and similar timing for unknown accounts and wrong passwords
  // so the endpoint cannot be used to check whether an email is registered.
  const passwordMatches = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, TIMING_GUARD_HASH).then(() => false);

  if (!user || !passwordMatches) {
    return res.status(401).json({ message: 'Incorrect username or password.' });
  }

  const accessToken = issueSession(res, user);
  return res.json({ user, accessToken });
}

export async function refresh(req, res) {
  const token = readCookie(req, REFRESH_COOKIE);

  if (!token) {
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }

  try {
    const payload = jwt.verify(token, env.jwtRefreshSecret);

    if (payload.sub === LOCAL_ADMIN_ID) {
      const localAdmin = getLocalAdminUser();
      if (!localAdmin) {
        clearRefreshCookie(res);
        return res.status(401).json({ message: 'Please sign in again.' });
      }
      const accessToken = issueSession(res, localAdmin);
      return res.json({ user: localAdmin, accessToken });
    }

    if (!isDatabaseReady()) return sendDatabaseUnavailable(res);

    const user = await User.findById(payload.sub).select('+tokenVersion');

    // Missing user, or a token issued before the last logout.
    if (!user || (payload.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      clearRefreshCookie(res);
      return res.status(401).json({ message: 'Please sign in again.' });
    }

    const accessToken = issueSession(res, user);
    return res.json({ user, accessToken });
  } catch {
    clearRefreshCookie(res);
    return res.status(401).json({ message: 'Your session expired. Please sign in again.' });
  }
}

export async function logout(req, res) {
  // Revoke the refresh token that came with this request, not just the cookie.
  // Best effort: an expired, forged or missing token just clears the cookie.
  const token = readCookie(req, REFRESH_COOKIE);

  if (token && isDatabaseReady()) {
    try {
      const payload = jwt.verify(token, env.jwtRefreshSecret);
      if (payload.sub !== LOCAL_ADMIN_ID && mongoose.isValidObjectId(payload.sub)) {
        await User.updateOne({ _id: payload.sub }, { $inc: { tokenVersion: 1 } });
      }
    } catch {
      // Nothing to revoke.
    }
  }

  clearRefreshCookie(res);
  return res.status(204).end();
}

export function me(req, res) {
  return res.json({ user: req.user });
}
