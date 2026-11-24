import mongoose from 'mongoose';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';
import { HttpError } from '../middleware/error.js';
import { trimmed } from '../utils/input.js';

const TYPES = ['full-time', 'part-time', 'contract', 'internship'];
const STATUSES = ['open', 'closed'];
const EDITABLE = [
  'title',
  'department',
  'location',
  'type',
  'status',
  'description',
  'salary',
  'closingDate',
];

function idOr404(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Job not found.');
  return id;
}

function fieldsFrom(body, partial = false) {
  const fields = {};
  for (const field of EDITABLE) {
    if (body?.[field] !== undefined) fields[field] = trimmed(body[field]);
  }

  if (!partial && (!fields.title || !fields.description)) {
    throw new HttpError(400, 'Title and description are required.');
  }
  if (fields.title === '') throw new HttpError(400, 'Title is required.');
  if (fields.description === '') throw new HttpError(400, 'Description is required.');
  if (fields.type && !TYPES.includes(fields.type)) {
    throw new HttpError(400, 'Choose a valid job type.');
  }
  if (fields.status && !STATUSES.includes(fields.status)) {
    throw new HttpError(400, 'Choose a valid job status.');
  }
  if (fields.closingDate) {
    const date = new Date(fields.closingDate);
    if (Number.isNaN(date.getTime())) throw new HttpError(400, 'Enter a valid closing date.');
    fields.closingDate = date;
  }
  if (fields.salary === '') delete fields.salary;

  return fields;
}

export async function listJobs(req, res) {
  const filter = {};
  if (req.query.status === 'open' || req.query.status === 'closed') {
    filter.status = req.query.status;
  }

  const jobs = await Job.find(filter).sort({ createdAt: -1 }).lean();
  const counts = await Application.aggregate([
    { $match: { job: { $in: jobs.map((job) => job._id) } } },
    { $group: { _id: '$job', count: { $sum: 1 } } },
  ]);
  const byJob = new Map(counts.map((entry) => [String(entry._id), entry.count]));

  res.json(
    jobs.map((job) => ({ ...job, applicantCount: byJob.get(String(job._id)) || 0 }))
  );
}

export async function getJob(req, res) {
  const job = await Job.findById(idOr404(req.params.id)).lean();
  if (!job) throw new HttpError(404, 'Job not found.');
  res.json(job);
}

export async function createJob(req, res) {
  const job = await Job.create({ ...fieldsFrom(req.body), postedBy: req.user.id });
  res.status(201).json(job);
}

export async function updateJob(req, res) {
  const job = await Job.findByIdAndUpdate(idOr404(req.params.id), fieldsFrom(req.body, true), {
    new: true,
    runValidators: true,
  });
  if (!job) throw new HttpError(404, 'Job not found.');
  res.json(job);
}

export async function deleteJob(req, res) {
  const job = await Job.findByIdAndDelete(idOr404(req.params.id));
  if (!job) throw new HttpError(404, 'Job not found.');
  res.status(204).end();
}
