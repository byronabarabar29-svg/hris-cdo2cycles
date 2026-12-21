import { Router } from 'express'
import {
  allowRoleExam,
  allowExam,
  approveCredentials,
  getApplicantExam,
  getCredentialsReview,
  grantRetake,
  listAllAttempts,
  listAttempts,
  reviewAttempt,
  startExam,
  submitExam,
  saveAnswer
} from '../controllers/examController.js'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { MANAGER_ROLES } from '../config/roles.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
const staffOnly = [requireAuth, requireStaff]
const managersOnly = [requireAuth, requireStaff, requireRole(...MANAGER_ROLES)]

router.post('/applications/:id/approve-credentials', ...staffOnly, asyncHandler(approveCredentials))
router.post('/applications/:id/allow-exam', ...staffOnly, asyncHandler(allowExam))
router.get('/applications/:id/credentials-review', ...staffOnly, asyncHandler(getCredentialsReview))
router.get('/applications/:id/attempts', ...managersOnly, asyncHandler(listAttempts))
router.get('/attempts', ...managersOnly, asyncHandler(listAllAttempts))

// Applicant routes check account ownership in the controller.
router.get('/applications/:id', requireAuth, asyncHandler(getApplicantExam))
router.post('/applications/:id/start', requireAuth, asyncHandler(startExam))
router.post('/applications/:id/submit', requireAuth, asyncHandler(submitExam))

router.patch('/applications/:id/answer', requireAuth, asyncHandler(saveAnswer))

router.get('/attempts/:id/review', ...managersOnly, asyncHandler(reviewAttempt))
router.post('/applications/:id/allow-role-exam', ...managersOnly, asyncHandler(allowRoleExam))
router.post('/attempts/:id/grant-retake', ...managersOnly, asyncHandler(grantRetake))

export default router
