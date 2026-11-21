import 'dotenv/config';
import crypto from 'node:crypto';

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const MIN_SECRET_LENGTH = 32;

function secret(name) {
  const value = process.env[name];

  if (value) {
    // The template values must never sign real sessions.
    if (isProduction && (value.length < MIN_SECRET_LENGTH || value.startsWith('replace-with'))) {
      throw new Error(
        `${name} must be a random value of at least ${MIN_SECRET_LENGTH} characters in production`
      );
    }
    return value;
  }

  if (isProduction) throw new Error(`${name} must be set in production`);

  console.warn(
    `[config] ${name} is not set; using a random development secret. ` +
      'Sessions will end when the server restarts.'
  );
  return crypto.randomBytes(32).toString('hex');
}

/*
 * The ADMIN_* values in server/.env are used for two things:
 *  1. bootstrapping the HR account in the `admins` collection on startup;
 *  2. an optional dev-only sign-in that works without MongoDB.
 */
function loadAdminFromEnv() {
  const username = (process.env.ADMIN_USERNAME || '').trim().toLowerCase();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!username || !email || password.length < 8) return null;

  return {
    username,
    email,
    password,
    firstName: (process.env.ADMIN_FIRST_NAME || 'HR').trim() || 'HR',
    lastName: (process.env.ADMIN_LAST_NAME || 'Admin').trim() || 'Admin',
  };
}

const adminFromEnv = loadAdminFromEnv();

const bootstrapAdmin = process.env.BOOTSTRAP_ADMIN !== 'false' && Boolean(adminFromEnv);

if (bootstrapAdmin && isProduction) {
  if (adminFromEnv.password.length < 12 || adminFromEnv.password === 'ChangeMe!2026') {
    throw new Error(
      'Set a strong ADMIN_PASSWORD (12+ characters, not the default) in production, or set BOOTSTRAP_ADMIN=false.'
    );
  }
}

function loadLocalAdmin() {
  if (process.env.LOCAL_ADMIN_LOGIN !== 'true' || isProduction) return null;
  if (!adminFromEnv) {
    console.warn(
      '[config] LOCAL_ADMIN_LOGIN needs ADMIN_USERNAME, ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters); local admin login is off.'
    );
    return null;
  }

  console.warn('[config] Local admin login is ON (development only). Never enable it in production.');
  return adminFromEnv;
}

const jwtAccessSecret = secret('JWT_ACCESS_SECRET');
const jwtRefreshSecret = secret('JWT_REFRESH_SECRET');

// Equal secrets would let a long-lived refresh token pass as an access token.
if (isProduction && jwtAccessSecret === jwtRefreshSecret) {
  throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different in production');
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cdo2cycles-hr-portal',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  nodeEnv,
  isProduction,
  jwtAccessSecret,
  jwtRefreshSecret,
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshTokenTtl: process.env.REFRESH_TOKEN_TTL || '7d',
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB) || 5,
  localAdmin: loadLocalAdmin(),
  adminAccount: adminFromEnv,
  bootstrapAdmin,
  resetBootstrapPassword: process.env.ADMIN_RESET_PASSWORD === 'true' && !isProduction,
};
