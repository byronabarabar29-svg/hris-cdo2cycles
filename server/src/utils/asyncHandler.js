import { removeUploadedRequestFiles } from '../middleware/upload.js'

/**
 * Runs a controller and forwards errors to the error middleware.
 *
 * If uploads were written to R2 during this request, failed requests should
 * clean up those objects so orphaned applicant files are not left behind.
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
