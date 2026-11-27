import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  addMyDocuments,
  createApplication,
  deleteApplication,
  downloadAttachment,
  downloadResume,
  getApplication,
  listApplications,
  myApplications,
  previewAttachment,
  previewResume,
  updateApplication,
  updateApplicationStatus,
  updateMyPosition,
} from '../controllers/applicationController.js'
import { optionalAuth, requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { MANAGER_ROLES } from '../config/roles.js'
import { applicationUpload, userDocumentUpload } from '../middleware/upload.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
const adminOnly = [requireAuth, requireStaff]
const managersOnly = [requireAuth, requireStaff, requireRole(...MANAGER_ROLES)]

// Status changes ask for the staff member's password; limit guessing attempts.
const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in a few minutes.' },
})

router.post('/', optionalAuth, applicationUpload, asyncHandler(createApplication))
router.get('/mine', requireAuth, asyncHandler(myApplications))
router.post('/mine/:id/files', requireAuth, userDocumentUpload, asyncHandler(addMyDocuments))
router.patch('/mine/:id/position', requireAuth, asyncHandler(updateMyPosition))

router.get('/', ...adminOnly, asyncHandler(listApplications))
router.get('/:id/resume', requireAuth, asyncHandler(downloadResume))
router.get('/:id/resume/preview', requireAuth, asyncHandler(previewResume))
router.get('/:id/files/:index', requireAuth, asyncHandler(downloadAttachment))
router.get('/:id/files/:index/preview', requireAuth, asyncHandler(previewAttachment))
router.get('/:id', ...adminOnly, asyncHandler(getApplication))
router.patch('/:id', ...adminOnly, asyncHandler(updateApplication))
router.put('/:id', ...adminOnly, asyncHandler(updateApplication))
router.post('/:id/status', ...adminOnly, sensitiveLimiter, asyncHandler(updateApplicationStatus))
router.delete('/:id', ...managersOnly, asyncHandler(deleteApplication))

export default router
