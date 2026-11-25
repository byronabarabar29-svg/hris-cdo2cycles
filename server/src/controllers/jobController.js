import { Application } from '../models/Application.js'
import { Job, JOB_STATUSES } from '../models/Job.js'
import { ApiError } from '../middleware/error.js'
import { cleanString } from '../utils/input.js'

async function withApplicantCount(doc) {
  const job = doc.toObject ? doc.toJSON() : doc
  job.applicantCount = await Application.countDocuments({ job: job._id })
  return job
}

export async function listJobs(req, res) {
  const filter = {}
  const status = cleanString(req.query.status, 20).toLowerCase()
  if (JOB_STATUSES.includes(status)) filter.status = status

  const jobs = await Job.find(filter).sort({ createdAt: -1 })
  res.json(await Promise.all(jobs.map(withApplicantCount)))
}

export async function getJob(req, res) {
  const job = await Job.findById(req.params.id)
  if (!job) throw new ApiError(404, 'Job not found.')
  res.json(await withApplicantCount(job))
}

export async function createJob(req, res) {
  const { title, department, location, type, status, description } = req.body
  if (!cleanString(title, 120) || !cleanString(description, 5000)) {
    throw new ApiError(400, 'Job title and description are required.')
  }

  const job = await Job.create({
    title: cleanString(title, 120),
    department: cleanString(department, 80),
    location: cleanString(location, 120),
    type: cleanString(type, 20).toLowerCase() || 'full-time',
    status: cleanString(status, 20).toLowerCase() || 'open',
    description: cleanString(description, 5000),
    postedBy: req.auth.id,
  })

  res.status(201).json(await withApplicantCount(job))
}

export async function updateJob(req, res) {
  const allowed = ['title', 'department', 'location', 'type', 'status', 'description']
  const patch = {}
  for (const field of allowed) {
    if (req.body[field] === undefined) continue
    patch[field] =
      typeof req.body[field] === 'string'
        ? cleanString(req.body[field], field === 'description' ? 5000 : 120)
        : req.body[field]
  }
  if (patch.type) patch.type = String(patch.type).toLowerCase()
  if (patch.status) patch.status = String(patch.status).toLowerCase()

  const job = await Job.findByIdAndUpdate(req.params.id, patch, {
    new: true,
    runValidators: true,
  })
  if (!job) throw new ApiError(404, 'Job not found.')
  res.json(await withApplicantCount(job))
}

export async function deleteJob(req, res) {
  const job = await Job.findByIdAndDelete(req.params.id)
  if (!job) throw new ApiError(404, 'Job not found.')
  res.status(204).end()
}
