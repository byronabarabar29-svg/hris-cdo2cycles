import path from 'node:path';
import { Application, APPLICATION_STATUSES } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { EMAIL_PATTERN, escapeRegex, pageValue, trimmed } from '../utils/input.js';
import {
  removeStoredFiles,
  removeUploadedFiles,
  resolveStoredPath,
  toStoredPath,
} from '../middleware/upload.js';

const PHONE_PATTERN = /^[+()0-9\s-]{7,24}$/;

function isAdmin(req) {
  return req.user?.role === 'admin';
}

function isOwner(req, application) {
  if (req.user?.id && String(req.user.id) !== 'local-admin') {
    if (String(application.user) === String(req.user.id)) return true;
  }
  return Boolean(req.user?.email && application.email === req.user.email);
}

function nameOf(user) {
  return `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || user?.username || 'HR';
}

async function jobFor(position) {
  if (!position) return null;
  const exact = new RegExp(`^${escapeRegex(position)}$`, 'i');
  return Job.findOne({ title: exact }).select('_id');
}

function filePaths(req) {
  const resume = req.files?.resume?.[0];
  const extras = req.files?.additionalFiles || [];
  return {
    resume: resume ? toStoredPath(resume.path) : undefined,
    additionalFiles: extras.map((file) => toStoredPath(file.path)),
  };
}

/** Reject with a clear message and delete any files multer already wrote. */
async function rejectUpload(req, res, status, message) {
  await removeUploadedFiles(req.files);
  return res.status(status).json({ message });
}

/**
 * Public application. Applicants creating an account also land here from
 * register(); signed-in users can apply again for another role.
 */
export async function createApplication(req, res, next) {
  try {
    const body = req.body || {};
    const firstName = trimmed(body.firstName ?? req.user?.firstName);
    const lastName = trimmed(body.lastName ?? req.user?.lastName);
    const email = trimmed(body.email ?? req.user?.email).toLowerCase();
    const phone = trimmed(body.phone ?? req.user?.phone);
    const position = trimmed(body.position);
    const note = trimmed(body.note);
    const consent = body.consent;

    if (!firstName || !lastName || !email || !position) {
      return await rejectUpload(req, res, 400, 'Please provide your name, email and the position you are applying for.');
    }
    if (!EMAIL_PATTERN.test(email)) {
      return await rejectUpload(req, res, 400, 'Enter a valid email address, like you@example.com.');
    }
    if (phone && !PHONE_PATTERN.test(phone)) {
      return await rejectUpload(req, res, 400, 'Enter a valid mobile number, like 0917 123 4567.');
    }
    if (note.length > 2000) {
      return await rejectUpload(req, res, 400, 'Your note must be 2000 characters or fewer.');
    }
    if (!(consent === true || consent === 'true' || consent === 'yes' || consent === 'on')) {
      return await rejectUpload(req, res, 400, 'Please agree to the privacy notice before sending your application.');
    }

    const job = await jobFor(position);
    const files = filePaths(req);
    const application = await Application.create({
      user: req.user?.id && !req.user?.isLocalAdmin && req.user?.role !== 'admin' ? req.user.id : undefined,
      firstName,
      lastName,
      username: trimmed(body.username ?? req.user?.username).toLowerCase() || undefined,
      email,
      phone,
      position,
      job: job?._id,
      note,
      resume: files.resume,
      additionalFiles: files.additionalFiles,
      consentGivenAt: consent ? new Date() : undefined,
      status: 'New',
      timeline: [{ status: 'New', note: 'Application received.', at: new Date() }],
    });

    return res.status(201).json({ application });
  } catch (error) {
    await removeUploadedFiles(req.files);
    return next(error);
  }
}

/** HR only: filtered, paginated board with a status summary. */
export async function listApplications(req, res) {
  const filter = {};
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const job = typeof req.query.job === 'string' ? req.query.job.trim().slice(0, 120) : '';

  if (status && APPLICATION_STATUSES.includes(status)) filter.status = status;
  if (job) filter.position = new RegExp(`^${escapeRegex(job)}$`, 'i');
  if (q) {
    const search = new RegExp(escapeRegex(q), 'i');
    filter.$or = [
      { firstName: search },
      { lastName: search },
      { email: search },
      { username: search },
      { position: search },
    ];
  }

  const page = pageValue(req.query.page, 1);
  const limit = pageValue(req.query.limit, 25);
  const [applications, total, grouped] = await Promise.all([
    Application.find(filter)
      .populate('job', 'title department')
      .populate('reviewedBy', 'firstName lastName username')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);

  const summary = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0]));
  for (const entry of grouped) summary[entry._id] = entry.count;

  return res.json({ applications, total, page, pages: Math.ceil(total / limit) || 1, summary });
}

/** Applicant's own applications, without exposing other people's data. */
export async function myApplications(req, res) {
  if (!req.user?.id || req.user?.isLocalAdmin) return res.json({ applications: [] });

  const filter = req.user.email ? { $or: [{ user: req.user.id }, { email: req.user.email }] } : { user: req.user.id };
  const applications = await Application.find(filter)
    .populate('job', 'title department location status')
    .sort({ createdAt: -1 });

  return res.json({ applications });
}

export async function getApplication(req, res) {
  const application = await Application.findById(req.params.id)
    .populate('job', 'title department')
    .populate('reviewedBy', 'firstName lastName username');

  if (!application) return res.status(404).json({ message: 'Application not found.' });
  if (!isAdmin(req) && !isOwner(req, application)) {
    return res.status(403).json({ message: 'You do not have permission to view that application.' });
  }

  return res.json({ application });
}

/** HR only: change status and optionally append an HR note to the timeline. */
export async function updateApplication(req, res) {
  const application = await Application.findById(req.params.id);
  if (!application) return res.status(404).json({ message: 'Application not found.' });

  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
  const status = body.status === undefined ? application.status : trimmed(body.status);
  const note = body.note === undefined ? '' : trimmed(body.note);

  if (!APPLICATION_STATUSES.includes(status)) {
    return res.status(400).json({ message: `Status must be one of: ${APPLICATION_STATUSES.join(', ')}.` });
  }
  if (note.length > 2000) {
    return res.status(400).json({ message: 'The note must be 2000 characters or fewer.' });
  }
  if (status === application.status && !note) {
    return res.status(400).json({ message: 'No changes were provided.' });
  }

  if (status !== application.status || note) {
    application.timeline.push({
      status,
      note: note || undefined,
      at: new Date(),
      by: req.user?.id && !req.user?.isLocalAdmin ? req.user.id : undefined,
      byName: req.user?.isLocalAdmin ? 'Local admin' : nameOf(req.user),
    });
  }
  application.status = status;
  application.reviewedBy = req.user?.id && !req.user?.isLocalAdmin ? req.user.id : undefined;
  await application.save();

  return res.json({ application });
}

/** HR only: remove an application and its uploaded documents. */
export async function deleteApplication(req, res) {
  const application = await Application.findByIdAndDelete(req.params.id);
  if (!application) return res.status(404).json({ message: 'Application not found.' });

  await removeStoredFiles([application.resume, ...(application.additionalFiles || [])]);
  return res.status(204).end();
}

/** Streams an applicant's document to the owner or HR. */
export function downloadApplicationFile(kind) {
  return async function sendApplicationFile(req, res, next) {
    try {
      const application = await Application.findById(req.params.id);
      if (!application) return res.status(404).json({ message: 'Application not found.' });
      if (!isAdmin(req) && !isOwner(req, application)) {
        return res.status(403).json({ message: 'You do not have permission to download that file.' });
      }

      const index = Number.parseInt(req.params.index, 10);
      const stored = kind === 'resume'
        ? application.resume
        : Number.isInteger(index) && index >= 0
          ? application.additionalFiles?.[index]
          : null;

      if (!stored) return res.status(404).json({ message: 'File not found.' });

      const fullPath = resolveStoredPath(stored);
      if (!fullPath) return res.status(404).json({ message: 'File not found.' });

      return res.download(fullPath, path.basename(fullPath));
    } catch (error) {
      return next(error);
    }
  };
}
