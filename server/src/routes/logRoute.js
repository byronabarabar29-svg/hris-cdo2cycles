import { Router } from 'express'
import { listStatusLogs } from '../controllers/logController.js'
import { requireAuth, requireStaff } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

// Staff-only: the log names staff members and applicant activity.
router.get('/', requireAuth, requireStaff, asyncHandler(listStatusLogs))

export default router
