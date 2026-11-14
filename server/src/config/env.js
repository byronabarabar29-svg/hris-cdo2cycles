import 'dotenv/config';
import crypto from 'node:crypto';

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function secret(name) {
  const value = process.env[name];
  if (value) return value;
  if (isProduction) throw new Error(`${name} must be set in production`);

  console.warn(
    `[config] ${name} is not set; using a random development secret. ` +
      'Sessions will end when the server restarts.'
  );
  return crypto.randomBytes(32).toString('hex');
}

/*
 * Optional local admin sign-in that works without MongoDB, using the ADMIN_*
 * values from server/.env. Strictly a development convenience: it is opt-in
 * (LOCAL_ADMIN_LOGIN=true), needs a password of 8+ characters and is always
 * off when NODE_ENV=production.
 */
function loadLocalAdmin() {
  if (process.env.LOCAL_ADMIN_LOGIN !== 'true') return null;

  if (isProduction) {
    console.warn('[config] LOCAL_ADMIN_LOGIN is ignored in production.');
    return null;
  }

  const username = (process.env.ADMIN_USERNAME || '').trim().toLowerCase();
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!username || password.length < 8) {
    console.warn(
      '[config] LOCAL_ADMIN_LOGIN needs ADMIN_USERNAME and an ADMIN_PASSWORD of 8+ characters; local admin login is off.'
    );
    return null;
  }

  console.warn('[config] Local admin login is ON (development only). Never enable it in production.');

  return {
    username,
    email,
    password,
    firstName: (process.env.ADMIN_FIRST_NAME || 'HR').trim(),
    lastName: (process.env.ADMIN_LAST_NAME || 'Admin').trim(),
  };
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cdo2cycles-hr-portal',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  nodeEnv,
  isProduction,
  jwtAccessSecret: secret('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: secret('JWT_REFRESH_SECRET'),
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshTokenTtl: process.env.REFRESH_TOKEN_TTL || '7d',
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB) || 5,
  localAdmin: loadLocalAdmin(),
};
