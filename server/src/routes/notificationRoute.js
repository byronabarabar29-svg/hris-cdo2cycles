import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  listNotifications,
  markNotificationsRead,
  notificationSummary,
} from '../controllers/notificationController.js'
import { requireAuth, requireStaff } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
const staffOnly = [requireAuth, requireStaff]

// The bell polls about once a minute per open tab; this leaves room for several tabs.
const pollLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many requests. Please wait a moment.' },
})

router.get('/', ...staffOnly, pollLimiter, asyncHandler(listNotifications))
router.get('/summary', ...staffOnly, pollLimiter, asyncHandler(notificationSummary))
router.post('/read', ...staffOnly, pollLimiter, asyncHandler(markNotificationsRead))

export default router
