import { Router } from 'express'
import { getStatistics } from '../controllers/statisticController.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

router.get('/', requireAuth, requireAdmin, asyncHandler(getStatistics))

export default router
