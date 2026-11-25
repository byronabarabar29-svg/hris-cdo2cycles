import { Router } from 'express'
import {
  createJob,
  deleteJob,
  getJob,
  listJobs,
  updateJob,
} from '../controllers/jobController.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

router.get('/', asyncHandler(listJobs))
router.get('/:id', asyncHandler(getJob))
router.post('/', requireAuth, requireAdmin, asyncHandler(createJob))
router.patch('/:id', requireAuth, requireAdmin, asyncHandler(updateJob))
router.put('/:id', requireAuth, requireAdmin, asyncHandler(updateJob))
router.delete('/:id', requireAuth, requireAdmin, asyncHandler(deleteJob))

export default router
