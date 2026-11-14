import { Job } from '../models/Job.js';

export const JOB_TYPES = ['full-time', 'part-time', 'contract', 'internship'];
export const JOB_STATUSES = ['open', 'closed'];

// Only these fields may be set by a request. Timestamps and Mongo internals are
// never accepted from the client.
const EDITABLE_FIELDS = ['title', 'department', 'location', 'type', 'description', 'status'];

function pickFields(body) {
  const fields = {};

  if (!body || typeof body !== 'object' || Array.isArray(body)) return fields;

  for (const field of EDITABLE_FIELDS) {
    if (body[field] === undefined) continue;

    if (typeof body[field] !== 'string') return null;
    fields[field] = body[field].trim();
  }

  return fields;
}

function validateFields(fields, { partial = false } = {}) {
  if ((!partial || fields.title !== undefined) && !fields.title) {
    return 'Job title is required.';
  }

  if ((!partial || fields.description !== undefined) && !fields.description) {
    return 'Job description is required.';
  }

  if (fields.type !== undefined && !JOB_TYPES.includes(fields.type)) {
    return `Job type must be one of: ${JOB_TYPES.join(', ')}.`;
  }

  if (fields.status !== undefined && !JOB_STATUSES.includes(fields.status)) {
    return 'Job status must be "open" or "closed".';
  }

  return null;
}

export async function listJobs(req, res) {
  const { status } = req.query;

  if (status !== undefined && !JOB_STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Job status must be "open" or "closed".' });
  }

  const filter = status ? { status } : {};
  return res.json(await Job.find(filter).sort({ createdAt: -1 }));
}

export async function getJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found.' });
  return res.json(job);
}

export async function createJob(req, res) {
  const fields = pickFields(req.body);
  if (!fields) {
    return res.status(400).json({ message: 'Job fields must be text values.' });
  }

  const validationError = validateFields(fields);

  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

  return res.status(201).json(await Job.create(fields));
}

export async function updateJob(req, res) {
  const fields = pickFields(req.body);
  if (!fields) {
    return res.status(400).json({ message: 'Job fields must be text values.' });
  }

  if (!Object.keys(fields).length) {
    return res.status(400).json({ message: 'No changes were provided.' });
  }

  const validationError = validateFields(fields, { partial: true });
  if (validationError) {
    return res.status(400).json({ message: validationError });
  }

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
  return res.status(204).end();
}
