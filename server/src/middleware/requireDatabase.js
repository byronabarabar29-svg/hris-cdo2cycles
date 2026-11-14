import mongoose from 'mongoose';

const MESSAGE = 'The database is unavailable. Start MongoDB and try again.';

/**
 * Returns 503 for routes that need MongoDB while the connection is down, so the
 * client gets a clear error instead of a hanging request or a proxied
 * connection failure.
 */
export function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

export function sendDatabaseUnavailable(res) {
  res.set('Retry-After', '10');
  return res.status(503).json({ message: MESSAGE });
}

export function requireDatabase(req, res, next) {
  if (isDatabaseReady()) return next();

  return sendDatabaseUnavailable(res);
}
