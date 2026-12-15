import { Router } from 'express'
import {
  addMyDocuments,
  advanceApplicationStage,
  createApplication,
  deleteApplication,
  downloadAttachment,
  downloadResume,
  getApplication,
  listApplications,
  markApplicationInReview,
  myApplications,
  previewAttachment,
  previewResume,
  grantApplicationReapplication,
  getApplicationRemarks,
  updateApplication,
  updateApplicationRemarks,
  updateApplicationStatus,
  updateMyPosition,
} from '../controllers/applicationController.js'
import { optionalAuth, requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { MANAGER_ROLES } from '../config/roles.js'
import { applicationLimiter, sensitiveLimiter } from '../middleware/rateLimit.js'
import { applicationUpload, userDocumentUpload } from '../middleware/upload.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
const adminOnly = [requireAuth, requireStaff]
const managersOnly = [requireAuth, requireStaff, requireRole(...MANAGER_ROLES)]

router.post('/', applicationLimiter, optionalAuth, applicationUpload, asyncHandler(createApplication))
router.get('/mine', requireAuth, asyncHandler(myApplications))
router.post('/mine/:id/files', requireAuth, userDocumentUpload, asyncHandler(addMyDocuments))
router.patch('/mine/:id/position', requireAuth, asyncHandler(updateMyPosition))

router.get('/', ...adminOnly, asyncHandler(listApplications))
router.get('/:id/resume', requireAuth, asyncHandler(downloadResume))
router.get('/:id/resume/preview', requireAuth, asyncHandler(previewResume))
router.get('/:id/files/:index', requireAuth, asyncHandler(downloadAttachment))
router.get('/:id/files/:index/preview', requireAuth, asyncHandler(previewAttachment))
router.get('/:id/remarks', ...adminOnly, asyncHandler(getApplicationRemarks))
router.patch('/:id/remarks', ...adminOnly, asyncHandler(updateApplicationRemarks))
router.get('/:id', ...adminOnly, asyncHandler(getApplication))
router.patch('/:id', ...adminOnly, asyncHandler(updateApplication))
router.put('/:id', ...adminOnly, asyncHandler(updateApplication))
router.post('/:id/status', ...adminOnly, sensitiveLimiter, asyncHandler(updateApplicationStatus))
router.post('/:id/reapplication', ...adminOnly, sensitiveLimiter, asyncHandler(grantApplicationReapplication))
router.post('/:id/review', ...adminOnly, asyncHandler(markApplicationInReview))
router.post('/:id/proceed', ...adminOnly, asyncHandler(advanceApplicationStage))
router.delete('/:id', ...managersOnly, asyncHandler(deleteApplication))

export default router
