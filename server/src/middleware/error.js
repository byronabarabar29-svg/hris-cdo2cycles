import multer from 'multer'
import { env } from '../config/env.js'

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function notFound(req, res, next) {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} was not found.`))
}

function statusForMongooseError(error) {
  if (error.name === 'ValidationError') return 400
  if (error.code === 11000) return 409
  return 500
}

function messageForMongooseError(error) {
  if (error.name === 'ValidationError') {
    return Object.values(error.errors || {}).map((item) => item.message).join(' ')
  }
  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || 'value'
    return `That ${field} is already in use.`
  }
  return 'Something went wrong. Please try again.'
}

export function errorHandler(error, req, res, next) {
  // Express 5 expects the 4-argument signature even when next is unused.
  void next
  let status = error.status || 500
  let message = error.message || 'Something went wrong. Please try again.'

  if (error instanceof multer.MulterError) {
    status = 400
    if (error.code === 'LIMIT_FILE_SIZE') {
      const limit = error.field === 'profilePicture' ? env.profilePhotoMaxMb : env.maxUploadMb
      message = `Each file must be ${limit} MB or smaller.`
    } else if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Unexpected upload field. Check the file inputs and try again.'
    } else {
      message = error.message
    }
  } else if (error.name === 'ValidationError' || error.code === 11000) {
    status = statusForMongooseError(error)
    message = messageForMongooseError(error)
  } else if (error.name === 'CastError') {
    status = 404
    message = 'That record could not be found.'
  }

  if (status >= 500) console.error(error)

  res.status(status).json({ message })
}
