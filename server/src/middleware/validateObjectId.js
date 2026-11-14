import mongoose from 'mongoose';

/**
 * Rejects malformed Mongo ObjectIds before they reach a controller. Without
 * this, Mongoose throws a CastError that the shared error handler reports as a
 * 400; a bad record identifier is really a 404 for the requested resource.
 */
export function validateObjectId(param = 'id', resource = 'Resource') {
  const message = `${resource} not found.`;

  return function validateId(req, res, next) {
    if (!mongoose.isValidObjectId(req.params[param])) {
      return res.status(404).json({ message });
    }

    return next();
  };
}
