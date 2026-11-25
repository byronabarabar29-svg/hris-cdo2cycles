import { Router } from 'express'
import {
  createJob,
  deleteJob,
  getJob,
  listJobs,
  updateJob,
} from '../controllers/jobController.js'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { MANAGER_ROLES } from '../config/roles.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
// Jobs are managed by Sudo and RST Admin only.
const managers = [requireAuth, requireStaff, requireRole(...MANAGER_ROLES)]

router.get('/', asyncHandler(listJobs))
router.get('/:id', asyncHandler(getJob))
router.post('/', ...managers, asyncHandler(createJob))
router.patch('/:id', ...managers, asyncHandler(updateJob))
router.put('/:id', ...managers, asyncHandler(updateJob))
router.delete('/:id', ...managers, asyncHandler(deleteJob))

export default router
