import { Router } from 'express'
import { createReferral } from '../controllers/referralController.js'
import { requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

router.use(requireAuth)
router.post('/', asyncHandler(createReferral))

export default router
