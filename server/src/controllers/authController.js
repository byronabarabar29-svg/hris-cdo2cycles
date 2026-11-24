import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import { HttpError } from '../middleware/error.js';

function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/api/auth',
  };
}

function ttlMilliseconds(ttl) {
  const match = /^(\d+)([dhm])$/.exec(ttl);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const unit = { d: 86_400_000, h: 3_600_000, m: 60_000 }[match[2]];
  return Number(match[1]) * unit;
}

function publicAdmin(admin) {
  return {
    id: admin.id,
    firstName: admin.firstName,
    lastName: admin.lastName,
    username: admin.username,
    email: admin.email,
    role: 'admin',
  };
}

function accessTokenFor(admin) {
  return jwt.sign(
    { sub: admin.id, role: 'admin', name: `${admin.firstName} ${admin.lastName}`.trim() },
    env.jwtAccessSecret,
    { expiresIn: env.accessTokenTtl }
  );
}

export async function login(req, res) {
  const identifier = String(
    req.body?.identifier ?? req.body?.username ?? req.body?.email ?? ''
  )
    .trim()
    .toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!identifier || !password) {
    throw new HttpError(400, 'Enter your username and password.');
  }

  const admin = await Admin.findOne({
    $or: [{ username: identifier }, { email: identifier }],
  }).select('+password');

  if (!admin || admin.isActive === false || !(await admin.comparePassword(password))) {
    throw new HttpError(401, 'Incorrect username or password.');
  }

  const refreshToken = jwt.sign({ sub: admin.id }, env.jwtRefreshSecret, {
    expiresIn: env.refreshTokenTtl,
  });

  res.cookie('refreshToken', refreshToken, {
    ...cookieOptions(),
    maxAge: ttlMilliseconds(env.refreshTokenTtl),
  });

  admin.lastLoginAt = new Date();
  await admin.save();

  res.json({ accessToken: accessTokenFor(admin), user: publicAdmin(admin) });
}

export async function refresh(req, res) {
  const token = readCookie(req, 'refreshToken');
  if (!token) throw new HttpError(401, 'Your session expired. Please sign in again.');

  let payload;
  try {
    payload = jwt.verify(token, env.jwtRefreshSecret);
  } catch {
    throw new HttpError(401, 'Your session expired. Please sign in again.');
  }

  const admin = await Admin.findById(payload.sub);
  if (!admin || admin.isActive === false) {
    throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
  }

  res.json({ accessToken: accessTokenFor(admin) });
}

export function logout(req, res) {
  res.clearCookie('refreshToken', cookieOptions());
  res.status(204).end();
}

export async function me(req, res) {
  const admin = await Admin.findById(req.user.id);
  if (!admin || admin.isActive === false) {
    throw new HttpError(401, 'Your session is no longer valid. Please sign in again.');
  }
  res.json({ user: publicAdmin(admin) });
}
