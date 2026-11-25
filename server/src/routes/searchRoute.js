import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { searchPeople } from '../controllers/searchController.js'
import { requireAuth, requireStaff } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

// A type-ahead box fires often; this still stops scripted scraping of the people list.
const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many searches. Wait a moment and try again.' },
})

router.get('/people', requireAuth, requireStaff, searchLimiter, asyncHandler(searchPeople))

export default router
