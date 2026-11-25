import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const here = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(here, '../../.env') })

const nodeEnv = process.env.NODE_ENV || 'development'
const isProduction = nodeEnv === 'production'

function isStrongSecret(value) {
  return Boolean(value) && value.length >= 32 && !/^(replace|change|your|xxx)/i.test(value)
}

const accessSecret = process.env.JWT_ACCESS_SECRET
const refreshSecret = process.env.JWT_REFRESH_SECRET
const secretsValid =
  isStrongSecret(accessSecret) &&
  isStrongSecret(refreshSecret) &&
  accessSecret !== refreshSecret

if (!secretsValid && isProduction) {
  throw new Error(
    'Set strong, distinct JWT_ACCESS_SECRET and JWT_REFRESH_SECRET (32+ characters) in production.'
  )
}

if (!secretsValid) {
  console.warn(
    'WARNING: JWT secrets are missing or weak. Using random development secrets; ' +
      'sessions will reset when the server restarts.'
  )
}

export const env = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI,
  jwt: {
    accessSecret: secretsValid ? accessSecret : crypto.randomBytes(32).toString('hex'),
    refreshSecret: secretsValid ? refreshSecret : crypto.randomBytes(32).toString('hex'),
    accessTtl: process.env.ACCESS_TOKEN_TTL || '15m',
    refreshTtl: process.env.REFRESH_TOKEN_TTL || '7d',
  },
  admin: {
    firstName: process.env.ADMIN_FIRST_NAME || 'HR',
    lastName: process.env.ADMIN_LAST_NAME || 'Admin',
    username: (process.env.ADMIN_USERNAME || 'admin').toLowerCase(),
    email: (process.env.ADMIN_EMAIL || 'hr@cdo2cycles.local').toLowerCase(),
    password: process.env.ADMIN_PASSWORD || '',
  },
  bootstrapAdmin: process.env.BOOTSTRAP_ADMIN !== 'false',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 465,
    secure: process.env.SMTP_SECURE !== 'false',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  },
  maxUploadMb: Number(process.env.MAX_UPLOAD_SIZE_MB) || 5,
  profilePhotoMaxMb: Number(process.env.PROFILE_PHOTO_MAX_MB) || 2,
}

if (!env.mongoUri) {
  throw new Error('MONGODB_URI is required. Copy server/.env.example to server/.env and set it.')
}
