import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  acceptInvite,
  confirmEmail,
  getInvite,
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

// Invite and email-confirm links are bearer tokens: limit guessing.
const tokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in a few minutes.' },
})

router.post('/login', signInLimiter, asyncHandler(login))
router.post('/register', signInLimiter, asyncHandler(register))
router.post('/refresh', asyncHandler(refresh))
router.post('/logout', asyncHandler(logout))
router.get('/me', requireAuth, asyncHandler(me))

router.get('/invite/:token', tokenLimiter, asyncHandler(getInvite))
router.post('/invite/accept', tokenLimiter, asyncHandler(acceptInvite))
router.post('/email/confirm', tokenLimiter, asyncHandler(confirmEmail))

export default router
