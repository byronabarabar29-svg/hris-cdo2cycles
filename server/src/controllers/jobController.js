import { Job } from '../models/Job.js';

export async function listJobs(req, res) {
  const filter = req.query.status ? { status: req.query.status } : {};
  res.json(await Job.find(filter).sort({ createdAt: -1 }));
}

export async function getJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  res.json(job);
}

export async function createJob(req, res) {
  res.status(201).json(await Job.create(req.body));
}

export async function updateJob(req, res) {
  const job = await Job.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!job) return res.status(404).json({ message: 'Job not found' });
  res.json(job);
}

export async function deleteJob(req, res) {
  const job = await Job.findByIdAndDelete(req.params.id);
  if (!job) return res.status(404).json({ message: 'Job not found' });
  res.status(204).end();
}
