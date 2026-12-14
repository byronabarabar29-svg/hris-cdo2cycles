import { removeUploadedRequestFiles } from '../services/fileStore.js'

/**
 * Runs a controller and forwards errors to the error middleware.
 *
<<<<<<< Updated upstream
 * If uploads were written to R2 during this request, failed requests should
 * clean up those objects so orphaned applicant files are not left behind.
=======
 * Controllers write parsed uploads to GridFS before validating the rest of the
 * request, so when the controller fails (authorization, database) those files
 * would be left behind. Clean them up on every failed request so applicant PII
 * is not retained and the database cannot fill up with failed submissions.
>>>>>>> Stashed changes
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(async (error) => {
    if (!res.headersSent) {
      await removeUploadedRequestFiles(req).catch(() => {
        // Cleanup must never mask the original error.
      })
    }
    next(error)
  })
