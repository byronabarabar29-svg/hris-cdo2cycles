import { connectDB, disconnectDB, ensureDatabase } from '../config/db.js'
import { Job } from '../models/Job.js'

const jobs = [
  {
    title: 'Service Mechanic',
    department: 'Service',
    location: 'Yamaha RevZone - Lapasan',
    type: 'full-time',
    status: 'open',
    description:
      'Diagnose, service and repair Yamaha motorcycles. Requires a motorcycle mechanic certification or equivalent shop experience and a valid driver’s license.',
  },
  {
    title: 'Parts Clerk',
    department: 'Parts',
    location: 'Yamaha RevZone - Lapasan',
    type: 'full-time',
    status: 'open',
    description:
      'Manage motorcycle parts inventory, assist the service counter and keep accurate stock records. Experience with Yamaha parts catalogs is an advantage.',
  },
  {
    title: 'Sales Consultant',
    department: 'Sales',
    location: 'Puerto Display Center',
    type: 'full-time',
    status: 'open',
    description:
      'Help customers choose a motorcycle, explain financing options and maintain showroom follow-up. Strong customer service skills are required.',
  },
]

try {
  await connectDB()
  await ensureDatabase([Job])
  for (const job of jobs) {
    const existing = await Job.findOne({ title: job.title })
    if (existing) {
      console.log(`Skipped existing job: ${job.title}`)
      continue
    }
    await Job.create(job)
    console.log(`Created job: ${job.title}`)
  }
} catch (error) {
  console.error(`Seed failed: ${error.message}`)
  process.exitCode = 1
} finally {
  await disconnectDB()
}
