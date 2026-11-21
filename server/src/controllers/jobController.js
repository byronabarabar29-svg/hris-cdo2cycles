import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { trimmed } from '../utils/input.js';

export const JOB_TYPES = ['full-time', 'part-time', 'contract', 'internship'];
export const JOB_STATUSES = ['open', 'closed'];

// The HR screen uses title case ("Full-time", "Open"); the database keeps the
// original lowercase values.
const TYPE_ALIASES = {
  'full-time': 'full-time',
  'full time': 'full-time',
  'part-time': 'part-time',
  'part time': 'part-time',
  contract: 'contract',
  internship: 'internship',
};
const STATUS_ALIASES = { open: 'open', closed: 'closed' };

// Only these fields may be set by a request. Timestamps and Mongo internals are
// never accepted from the client.
const EDITABLE_FIELDS = ['title', 'department', 'location', 'type', 'description', 'status', 'salary', 'closingDate'];

function pickFields(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const fields = {};

  for (const field of EDITABLE_FIELDS) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== 'string') return null;
    fields[field] = trimmed(body[field]);
  }

  if (fields.closingDate !== undefined && fields.closingDate) {
    const date = new Date(fields.closingDate);
    if (Number.isNaN(date.getTime())) return null;
    fields.closingDate = date.toISOString();
  } else if (fields.closingDate === '') {
    fields.closingDate = null;
  }

  return fields;
}

function validateFields(fields, { partial = false } = {}) {
  if ((!partial || fields.title !== undefined) && !fields.title) {
    return 'Job title is required.';
  }
  if (fields.title && fields.title.length > 120) return 'Job title must be 120 characters or fewer.';
  if (fields.department && fields.department.length > 120) return 'Department must be 120 characters or fewer.';
  if (fields.location && fields.location.length > 120) return 'Location must be 120 characters or fewer.';
  if (fields.salary && fields.salary.length > 80) return 'Salary must be 80 characters or fewer.';

  if ((!partial || fields.description !== undefined) && !fields.description) {
    return 'Job description is required.';
  }
  if (fields.description && fields.description.length > 10_000) {
    return 'Job description must be 10,000 characters or fewer.';
  }

  if (fields.type !== undefined && !TYPE_ALIASES[fields.type.toLowerCase()]) {
    return `Job type must be one of: ${JOB_TYPES.join(', ')}.`;
  }
  if (fields.type !== undefined) fields.type = TYPE_ALIASES[fields.type.toLowerCase()];

  if (fields.status !== undefined && !STATUS_ALIASES[fields.status.toLowerCase()]) {
    return 'Job status must be "open" or "closed".';
  }
  if (fields.status !== undefined) fields.status = STATUS_ALIASES[fields.status.toLowerCase()];

  return null;
}

/** Adds the applicant count shown in the HR jobs table. */
async function withApplicantCounts(jobs) {
  const grouped = await Application.aggregate([{ $group: { _id: '$job', count: { $sum: 1 } } }]);
  const counts = new Map(grouped.map((entry) => [String(entry._id), entry.count]));
  return jobs.map((job) => ({
    ...(typeof job.toObject === 'function' ? job.toObject() : job),
    applicants: counts.get(String(job._id)) || 0,
  }));
}

export async function listJobs(req, res) {
  const requested = typeof req.query.status === 'string' ? req.query.status.toLowerCase() : '';
  if (requested && !STATUS_ALIASES[requested]) {
    return res.status(400).json({ message: 'Job status must be "open" or "closed".' });
  }

  const filter = requested ? { status: STATUS_ALIASES[requested] } : {};
  const jobs = await Job.find(filter).sort({ createdAt: -1 });
  return res.json(await withApplicantCounts(jobs));
}

export async function getJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found.' });
  const [result] = await withApplicantCounts([job]);
  return res.json(result);
}

export async function createJob(req, res) {
  const fields = pickFields(req.body);
  if (!fields) return res.status(400).json({ message: 'Job fields must be text values.' });

  const validationError = validateFields(fields);
  if (validationError) return res.status(400).json({ message: validationError });

  if (req.user?.id && !req.user?.isLocalAdmin) fields.postedBy = req.user.id;
  return res.status(201).json(await Job.create(fields));
}

export async function updateJob(req, res) {
  const fields = pickFields(req.body);
  if (!fields) return res.status(400).json({ message: 'Job fields must be text values.' });
  if (!Object.keys(fields).length) return res.status(400).json({ message: 'No changes were provided.' });

  const validationError = validateFields(fields, { partial: true });
  if (validationError) return res.status(400).json({ message: validationError });

  const job = await Job.findByIdAndUpdate(req.params.id, fields, {
    new: true,
    runValidators: true,
  });
  if (!job) return res.status(404).json({ message: 'Job not found.' });
  return res.json(job);
}

export async function deleteJob(req, res) {
  const job = await Job.findByIdAndDelete(req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found.' });

  // Keep applications as history, but detach them from the deleted job.
  await Application.updateMany({ job: job._id }, { $unset: { job: 1 } });
  return res.status(204).end();
}
