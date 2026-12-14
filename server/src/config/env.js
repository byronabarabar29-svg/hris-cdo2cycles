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

/**
 * Express `trust proxy` value. Defaults to false: only enable it when the app
 * really sits behind a trusted proxy, otherwise clients can spoof their IP.
 * Accepts a hop count ("1") or a subnet/name ("loopback"). "true" is treated
 * as one trusted hop: Express's fully permissive mode lets any client spoof
 * req.ip, and express-rate-limit rejects it.
 */
function parseTrustProxy(value) {
  if (value === undefined || value === '') return false
  const text = String(value).trim()
  if (text === 'true') return 1
  if (text === 'false') return false
  if (/^\d+$/.test(text)) return Number(text)
  return text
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
  // Leave unset when the app is exposed directly. Set to 1 (or your proxy
  // subnet) only when a trusted reverse proxy is in front and overwrites
  // X-Forwarded-For; otherwise req.ip can be spoofed to bypass rate limits.
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 465,
    secure: process.env.SMTP_SECURE !== 'false',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
  },
  // Optional exam question generation. Leave AI_API_KEY empty to keep the AI
  // tab in the exam builder disabled. Any OpenAI-compatible endpoint works
  // (OpenAI, OpenRouter, Groq, a local gateway) by changing AI_BASE_URL.
  ai: {
    apiKey: process.env.AI_API_KEY || '',
    provider: process.env.AI_PROVIDER || 'openai',
    baseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    model: process.env.AI_MODEL || 'gpt-4o-mini',
  },
  maxUploadMb: Number(process.env.MAX_UPLOAD_SIZE_MB) || 5,
  profilePhotoMaxMb: Number(process.env.PROFILE_PHOTO_MAX_MB) || 2,
<<<<<<< Updated upstream
  r2: {
    accountId: process.env.R2_ACCOUNT_ID || '',
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    bucketName: process.env.R2_BUCKET_NAME || '',
    endpoint: (process.env.R2_ENDPOINT || (process.env.R2_ACCOUNT_ID ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : '')).replace(/\/+$/, ''),
=======
  // Applicant files (resumes, documents, profile photos) are stored in
  // MongoDB GridFS. Change the bucket name only if it clashes with other data.
  gridfs: {
    bucket: process.env.GRIDFS_BUCKET || 'uploads',
>>>>>>> Stashed changes
  },
}

if (!env.mongoUri) {
  throw new Error('MONGODB_URI is required. Copy server/.env.example to server/.env and set it.')
}
