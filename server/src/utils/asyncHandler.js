import { removeUploadedRequestFiles } from '../middleware/upload.js'

/**
 * Runs a controller and forwards errors to the error middleware.
 *
 * Multer writes uploads to disk before the controller starts, so when the
 * controller fails (validation, authorization, database) those files would be
 * left behind. Clean them up on every failed request so applicant PII is not
 * retained and disk space cannot be exhausted by failed public submissions.
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(async (error) => {
    // If the response already started, the controller may have committed the
    // files; only clean up requests that failed before anything was sent.
    if (!res.headersSent) {
      await removeUploadedRequestFiles(req).catch(() => {
        // Cleanup must never mask the original error.
      })
    }
    next(error)
  })
