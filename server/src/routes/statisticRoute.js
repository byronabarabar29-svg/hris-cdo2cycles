import { Router } from 'express'
import { getStatistics } from '../controllers/statisticController.js'
import { requireAuth, requireStaff } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

router.get('/', requireAuth, requireStaff, asyncHandler(getStatistics))

export default router
