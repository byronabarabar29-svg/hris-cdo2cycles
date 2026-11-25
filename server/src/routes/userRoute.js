import { Router } from 'express'
import {
  deleteUser,
  getProfilePicture,
  getUser,
  listUsers,
  setUserStatus,
  updateCredentials,
  updateUser,
  uploadProfilePicture,
} from '../controllers/userController.js'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { MANAGER_ROLES } from '../config/roles.js'
import { profilePictureUpload } from '../middleware/upload.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()

router.use(requireAuth)
router.get('/', requireStaff, asyncHandler(listUsers))
router.patch('/:id/status', requireStaff, requireRole(...MANAGER_ROLES), asyncHandler(setUserStatus))
router.get('/:id/photo', asyncHandler(getProfilePicture))
router.post('/:id/photo', profilePictureUpload, asyncHandler(uploadProfilePicture))
router.patch('/:id/credentials', asyncHandler(updateCredentials))
router.put('/:id/credentials', asyncHandler(updateCredentials))
router.get('/:id', asyncHandler(getUser))
router.patch('/:id', asyncHandler(updateUser))
router.put('/:id', asyncHandler(updateUser))
router.delete('/:id', asyncHandler(deleteUser))

export default router
