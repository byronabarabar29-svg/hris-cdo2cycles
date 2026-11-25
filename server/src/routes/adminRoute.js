import { Router } from 'express'
import { getAdmin, listAdmins } from '../controllers/adminController.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

router.use(requireAuth, requireAdmin)
router.get('/', asyncHandler(listAdmins))
router.get('/:id', asyncHandler(getAdmin))

export default router
