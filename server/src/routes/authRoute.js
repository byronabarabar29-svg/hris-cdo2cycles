import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  login,
  logout,
  me,
  refresh,
  register,
} from '../controllers/authController.js'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

const signInLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Try again in a few minutes.' },
})

router.post('/login', signInLimiter, asyncHandler(login))
router.post('/register', signInLimiter, asyncHandler(register))
router.post('/refresh', asyncHandler(refresh))
router.post('/logout', asyncHandler(logout))
router.get('/me', requireAuth, asyncHandler(me))

export default router
