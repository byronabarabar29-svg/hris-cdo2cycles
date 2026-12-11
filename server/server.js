import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
// import dotenv from 'dotenv' dotenv.config() // process.env.TEST

import { env } from './src/config/env.js'
import { connectDB, disconnectDB, ensureDatabase } from './src/config/db.js'
import { Admin } from './src/models/Admin.js'
import { Application } from './src/models/Application.js'
import { Exam } from './src/models/Exam.js'
import { ExamAttempt } from './src/models/ExamAttempt.js'
import { Job } from './src/models/Job.js'
import { Referral } from './src/models/Referral.js'
import { User } from './src/models/User.js'
import { errorHandler, notFound } from './src/middleware/error.js'
import { ensureSudo, migrateAccounts } from './src/config/bootstrap.js'
import { verifyMailer } from './src/utils/mailer.js'
import adminRoutes from './src/routes/adminRoute.js'
import adminExamRoutes from './src/routes/adminExamRoute.js'
import applicationRoutes from './src/routes/applicationRoute.js'
import authRoutes from './src/routes/authRoute.js'
import examRoutes from './src/routes/examRoute.js'
import jobRoutes from './src/routes/jobRoute.js'
import logRoutes from './src/routes/logRoute.js'
import notificationRoutes from './src/routes/notificationRoute.js'
import referralRoutes from './src/routes/referralRoute.js'
import searchRoutes from './src/routes/searchRoute.js'
import statisticRoutes from './src/routes/statisticRoute.js'
import userRoutes from './src/routes/userRoute.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const clientDist = path.resolve(here, '../client/dist')

const app = express()

if (env.isProduction) {
  // Set to true only when a trusted reverse proxy/LB overwrites
  // X-Forwarded-For. It defaults to false so a directly exposed app cannot be
  // tricked into trusting a client-supplied IP (which would bypass rate limits).
  app.set('trust proxy', env.trustProxy)
}

app.use(helmet())
app.use(cors({ origin: env.clientOrigin, credentials: true }))
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())

app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/admins', adminRoutes)
app.use('/api/jobs', jobRoutes)
app.use('/api/applications', applicationRoutes)
app.use('/api/logs', logRoutes)
app.use('/api/exams/admin', adminExamRoutes)
app.use('/api/exams', examRoutes)
app.use('/api/statistics', statisticRoutes)
app.use('/api/search', searchRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/referrals', referralRoutes)

if (env.isProduction) {
  app.use(express.static(clientDist, { index: false }))
  app.get(/^\/(?!api(?:\/|$)).*/, (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'))
  })
}

app.use(notFound)
app.use(errorHandler)

let server

try {
  await connectDB()
  const { created } = await ensureDatabase([User, Admin, Job, Application, Exam, ExamAttempt, Referral])
  if (created.length) {
    console.log(`Created collections: ${created.join(', ')}`)
  }
  await migrateAccounts()
  if (env.bootstrapAdmin) {
    const result = await ensureSudo()
    if (result.action === 'created') console.log(`Sudo account created: ${result.username}`)
  }
  await verifyMailer()
  server = app.listen(env.port, () => {
    console.log(`Server running at http://localhost:${env.port}`)
  })
} catch (error) {
  console.error(`Failed to start server: ${error.message}`)
  process.exit(1)
}

async function shutdown(signal) {
  console.log(`${signal} received. Shutting down…`)
  if (server) await new Promise((resolve) => server.close(resolve))
  await disconnectDB()
  process.exit(0)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

export default app
