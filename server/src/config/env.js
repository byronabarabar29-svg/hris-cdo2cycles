import 'dotenv/config';
import crypto from 'node:crypto';

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function secret(name) {
  const value = process.env[name];
  const looksSafe = value && value.length >= 32 && !value.startsWith('replace-with');

  if (looksSafe) return value;
  if (isProduction) {
    throw new Error(`${name} must be a random value of at least 32 characters in production`);
  }

  console.warn(`[config] ${name} is not set; using a random development secret.`);
  return crypto.randomBytes(32).toString('hex');
}

const jwtAccessSecret = secret('JWT_ACCESS_SECRET');
const jwtRefreshSecret = secret('JWT_REFRESH_SECRET');

if (jwtAccessSecret === jwtRefreshSecret) {
  throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
}

const admin = {
  firstName: (process.env.ADMIN_FIRST_NAME || 'HR').trim(),
  lastName: (process.env.ADMIN_LAST_NAME || 'Admin').trim(),
  username: (process.env.ADMIN_USERNAME || '').trim().toLowerCase(),
  email: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  password: process.env.ADMIN_PASSWORD || '',
};
const bootstrapAdmin = process.env.BOOTSTRAP_ADMIN !== 'false';

if (
  isProduction &&
  bootstrapAdmin &&
  admin.password &&
  (admin.password.length < 12 || admin.password === 'ChangeMe!2026')
) {
  throw new Error('Set a strong ADMIN_PASSWORD in production, or set BOOTSTRAP_ADMIN=false.');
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
  bootstrapAdmin,
  admin,
};
