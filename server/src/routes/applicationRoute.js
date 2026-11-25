import { Router } from 'express'
import {
  addMyDocuments,
  createApplication,
  deleteApplication,
  downloadAttachment,
  downloadResume,
  getApplication,
  listApplications,
  myApplications,
  updateApplication,
  updateMyPosition,
} from '../controllers/applicationController.js'
import { optionalAuth, requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { MANAGER_ROLES } from '../config/roles.js'
import { applicationUpload, userDocumentUpload } from '../middleware/upload.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
const adminOnly = [requireAuth, requireStaff]
const managersOnly = [requireAuth, requireStaff, requireRole(...MANAGER_ROLES)]

router.post('/', optionalAuth, applicationUpload, asyncHandler(createApplication))
router.get('/mine', requireAuth, asyncHandler(myApplications))
router.post('/mine/:id/files', requireAuth, userDocumentUpload, asyncHandler(addMyDocuments))
router.patch('/mine/:id/position', requireAuth, asyncHandler(updateMyPosition))

router.get('/', ...adminOnly, asyncHandler(listApplications))
router.get('/:id/resume', requireAuth, asyncHandler(downloadResume))
router.get('/:id/files/:index', requireAuth, asyncHandler(downloadAttachment))
router.get('/:id', ...adminOnly, asyncHandler(getApplication))
router.patch('/:id', ...adminOnly, asyncHandler(updateApplication))
router.put('/:id', ...adminOnly, asyncHandler(updateApplication))
router.delete('/:id', ...managersOnly, asyncHandler(deleteApplication))

export default router
