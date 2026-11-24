import { env } from '../config/env.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function notFound(req, res) {
  res.status(404).json({ message: 'Not found' });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `Each file must be ${env.maxUploadSizeMb} MB or less.`
        : 'The uploaded files could not be accepted.';
    return res.status(400).json({ message });
  }

  if (err.code === 11000) {
    return res.status(409).json({ message: 'That email or username is already in use.' });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: err.message });
  }

  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);

  return res
    .status(status)
    .json({ message: status === 500 ? 'Something went wrong on the server.' : err.message });
}
