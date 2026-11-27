import { Router } from 'express'
import { searchPeople } from '../controllers/searchController.js'
import { requireAuth, requireStaff } from '../middleware/auth.js'
import { searchLimiter } from '../middleware/rateLimit.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

router.get('/people', requireAuth, requireStaff, searchLimiter, asyncHandler(searchPeople))

export default router
