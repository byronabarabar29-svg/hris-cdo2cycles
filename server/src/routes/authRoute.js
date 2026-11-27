import { Router } from 'express'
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
import { signInLimiter, tokenLimiter } from '../middleware/rateLimit.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

router.post('/login', signInLimiter, asyncHandler(login))
router.post('/register', signInLimiter, asyncHandler(register))
router.post('/refresh', asyncHandler(refresh))
router.post('/logout', asyncHandler(logout))
router.get('/me', requireAuth, asyncHandler(me))

router.get('/invite/:token', tokenLimiter, asyncHandler(getInvite))
router.post('/invite/accept', tokenLimiter, asyncHandler(acceptInvite))
router.post('/email/confirm', tokenLimiter, asyncHandler(confirmEmail))

export default router
