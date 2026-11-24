import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { Application, APPLICATION_STATUSES } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { uploadDir } from '../middleware/upload.js';
import { HttpError } from '../middleware/error.js';
import { EMAIL_PATTERN, escapeRegex, trimmed, validPhone } from '../utils/input.js';

function idOr404(id) {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Application not found.');
  return id;
}

function safePath(filename) {
  return filename ? path.join(uploadDir, path.basename(filename)) : null;
}

function deleteFiles(filenames) {
  for (const filename of filenames) {
    const file = safePath(filename);
    if (!file) continue;
    try {
      fs.rmSync(file, { force: true });
    } catch (error) {
      console.warn(`Could not delete ${file}: ${error.message}`);
    }
  }
}

function sendFile(res, filename) {
  const file = safePath(filename);
  if (!file || !fs.existsSync(file)) throw new HttpError(404, 'File not found.');
  res.download(file, path.basename(filename));
}

function uploadedFilenames(files) {
  return [
    files?.resume?.[0]?.filename,
    ...(files?.additionalFiles || []).map((file) => file.filename),
  ].filter(Boolean);
}

export async function createApplication(req, res) {
  const body = req.body || {};
  const filenames = uploadedFilenames(req.files);

  try {
    const firstName = trimmed(body.firstName);
    const lastName = trimmed(body.lastName);
    const email = trimmed(body.email).toLowerCase();
    const phone = trimmed(body.phone);
    const note = trimmed(body.note);
    const jobId = trimmed(body.job);

    if (!firstName || !lastName || !email) {
      throw new HttpError(400, 'First name, last name and email are required.');
    }
    if (!EMAIL_PATTERN.test(email)) {
      throw new HttpError(400, 'Enter a valid email address, like name@example.com.');
    }
    if (!validPhone(phone)) {
      throw new HttpError(400, 'Enter a valid mobile number, like 0917 123 4567.');
    }
    if (!['yes', 'true', 'on', '1'].includes(String(body.consent).toLowerCase())) {
      throw new HttpError(400, 'Please agree to the data privacy notice.');
    }

    let job = null;
    if (jobId) {
      if (!mongoose.isValidObjectId(jobId)) throw new HttpError(400, 'Choose a valid job.');
      job = await Job.findById(jobId);
      if (!job) throw new HttpError(400, 'Choose a valid job.');
    }

    const position = job ? job.title : trimmed(body.position);
    if (!position) throw new HttpError(400, 'Choose the position you are applying for.');

    const application = await Application.create({
      firstName,
      lastName,
      username: trimmed(body.username).toLowerCase() || undefined,
      email,
      phone,
      position,
      job: job?._id,
      note,
      resume: req.files?.resume?.[0]?.filename,
      additionalFiles: (req.files?.additionalFiles || []).map((file) => file.filename),
      consentGivenAt: new Date(),
      timeline: [{ status: 'New', note: 'Application received.' }],
    });
    res.status(201).json(application);
  } catch (error) {
    // Also covers validation failures after multer has already saved the files.
    deleteFiles(filenames);
    throw error;
  }
}

export async function listApplications(req, res) {
  const filter = {};
  const status = trimmed(req.query.status);
  if (status) {
    if (!APPLICATION_STATUSES.includes(status)) throw new HttpError(400, 'Choose a valid status.');
    filter.status = status;
  }

  const search = trimmed(req.query.q);
  if (search) {
    const pattern = escapeRegex(search);
    filter.$or = ['firstName', 'lastName', 'email', 'position'].map((field) => ({
      [field]: { $regex: pattern, $options: 'i' },
    }));
  }

  const job = trimmed(req.query.job);
  if (job) {
    if (!mongoose.isValidObjectId(job)) throw new HttpError(400, 'Choose a valid job.');
    filter.job = job;
  }

  const applications = await Application.find(filter).sort({ createdAt: -1 }).lean();
  const counts = {
    total: await Application.countDocuments(),
    new: await Application.countDocuments({ status: 'New' }),
    interview: await Application.countDocuments({ status: 'Interview' }),
  };

  res.json({ applications, counts });
}

export async function getApplication(req, res) {
  const application = await Application.findById(idOr404(req.params.id)).lean();
  if (!application) throw new HttpError(404, 'Application not found.');
  res.json(application);
}

export async function updateApplication(req, res) {
  const application = await Application.findById(idOr404(req.params.id));
  if (!application) throw new HttpError(404, 'Application not found.');

  const status = trimmed(req.body?.status);
  const note = trimmed(req.body?.note);
  if (!status && !note) throw new HttpError(400, 'Provide a status or a note.');
  if (status && !APPLICATION_STATUSES.includes(status)) {
    throw new HttpError(400, 'Choose a valid status.');
  }

  if (status && status !== application.status) {
    application.status = status;
    application.timeline.push({
      status,
      note: note || `Status changed to ${status}.`,
      by: req.user.id,
      byName: req.user.name || 'HR',
    });
  } else if (note) {
    application.timeline.push({
      status: application.status,
      note,
      by: req.user.id,
      byName: req.user.name || 'HR',
    });
  }

  application.reviewedBy = req.user.id;
  await application.save();
  res.json(application);
}

export async function deleteApplication(req, res) {
  const application = await Application.findByIdAndDelete(idOr404(req.params.id));
  if (!application) throw new HttpError(404, 'Application not found.');
  deleteFiles([application.resume, ...(application.additionalFiles || [])]);
  res.status(204).end();
}

export async function downloadResume(req, res) {
  const application = await Application.findById(idOr404(req.params.id)).lean();
  if (!application) throw new HttpError(404, 'Application not found.');
  if (!application.resume) throw new HttpError(404, 'No résumé was uploaded.');
  sendFile(res, application.resume);
}

export async function downloadAttachment(req, res) {
  const application = await Application.findById(idOr404(req.params.id)).lean();
  if (!application) throw new HttpError(404, 'Application not found.');
  const filename = application.additionalFiles?.[Number(req.params.index)];
  if (!filename) throw new HttpError(404, 'File not found.');
  sendFile(res, filename);
}
