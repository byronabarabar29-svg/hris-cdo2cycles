import { Router } from 'express'
import {
  listNotifications,
  markNotificationsRead,
  notificationSummary,
} from '../controllers/notificationController.js'
import { requireAuth, requireStaff } from '../middleware/auth.js'
import { pollLimiter } from '../middleware/rateLimit.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
const staffOnly = [requireAuth, requireStaff]

router.get('/', ...staffOnly, pollLimiter, asyncHandler(listNotifications))
router.get('/summary', ...staffOnly, pollLimiter, asyncHandler(notificationSummary))
router.post('/read', ...staffOnly, pollLimiter, asyncHandler(markNotificationsRead))

export default router
