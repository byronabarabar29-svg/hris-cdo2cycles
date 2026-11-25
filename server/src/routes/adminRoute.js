import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import {
  changeMyPassword,
  getAdmin,
  getMe,
  inviteStaff,
  listAdmins,
  requestEmailChange,
  resendInvite,
  revokeInvite,
  updateMe,
  updateStaff,
} from '../controllers/adminController.js'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { MANAGER_ROLES } from '../config/roles.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

// Limits password guessing on the self-service forms and invite email spam.
const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in a few minutes.' },
})

const managers = requireRole(...MANAGER_ROLES)

router.use(requireAuth, requireStaff)

// Own account. Registered before "/:id" so "me" is not read as an id.
router.get('/me', asyncHandler(getMe))
router.patch('/me', asyncHandler(updateMe))
router.post('/me/password', sensitiveLimiter, asyncHandler(changeMyPassword))
router.post('/me/email', sensitiveLimiter, asyncHandler(requestEmailChange))

// Team
router.get('/', asyncHandler(listAdmins))
router.post('/invite', managers, sensitiveLimiter, asyncHandler(inviteStaff))
router.get('/:id', asyncHandler(getAdmin))
router.patch('/:id', managers, asyncHandler(updateStaff))
router.post('/:id/resend-invite', managers, sensitiveLimiter, asyncHandler(resendInvite))
router.delete('/:id/invite', managers, asyncHandler(revokeInvite))

export default router
