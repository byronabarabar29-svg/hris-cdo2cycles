import mongoose from 'mongoose';
import { env } from '../config/env.js';

export function notFound(req, res) {
  res.status(404).json({ message: `Not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `Each file must be ${env.maxUploadSizeMb} MB or smaller.`
        : 'Could not upload the file. Use up to 1 résumé and 3 extra PDF, DOC or DOCX files.';
    return res.status(400).json({ message });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body must be valid JSON.' });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    return res.status(409).json({ message: `That ${field} is already in use.` });
  }

  let status = err.status || err.statusCode || 500;

  if (err.name === 'ValidationError') status = 400;
  if (err.name === 'CastError') status = 400;
  if (err.type === 'entity.too.large') status = 413;

  if (status >= 500) console.error(err);

  if (status >= 500 && mongoose.connection.readyState !== 1) {
    return res
      .status(503)
      .json({ message: 'The database is unavailable. Start MongoDB and try again.' });
  }

  const message =
    status >= 500
      ? 'Server error'
      : err.type === 'entity.too.large'
        ? 'That request is too large.'
        : err.message;

  return res.status(status).json({ message });
}
