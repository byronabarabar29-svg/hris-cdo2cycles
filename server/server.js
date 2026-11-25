import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'

import { env } from './src/config/env.js'
import { connectDB, disconnectDB, ensureDatabase } from './src/config/db.js'
import { Admin } from './src/models/Admin.js'
import { Application } from './src/models/Application.js'
import { Job } from './src/models/Job.js'
import { Referral } from './src/models/Referral.js'
import { User } from './src/models/User.js'
import { errorHandler, notFound } from './src/middleware/error.js'
import adminRoutes from './src/routes/adminRoute.js'
import applicationRoutes from './src/routes/applicationRoute.js'
import authRoutes from './src/routes/authRoute.js'
import jobRoutes from './src/routes/jobRoute.js'
import referralRoutes from './src/routes/referralRoute.js'
import statisticRoutes from './src/routes/statisticRoute.js'
import userRoutes from './src/routes/userRoute.js'

const app = express()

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
app.use('/api/statistics', statisticRoutes)
app.use('/api/referrals', referralRoutes)

app.use(notFound)
app.use(errorHandler)

async function ensureAdmin() {
  const { username, email, password } = env.admin
  if (!env.bootstrapAdmin || !username || !email || password.length < 8) return

  const existing = await Admin.findOne({ $or: [{ username }, { email }] })
  if (existing) return

  await Admin.create({
    firstName: env.admin.firstName,
    lastName: env.admin.lastName,
    username,
    email,
    password,
  })
  console.log(`HR account created: ${username}`)
}

let server

try {
  await connectDB()
  const { created } = await ensureDatabase([User, Admin, Job, Application, Referral])
  if (created.length) {
    console.log(`Created collections: ${created.join(', ')}`)
  }
  await ensureAdmin()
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
