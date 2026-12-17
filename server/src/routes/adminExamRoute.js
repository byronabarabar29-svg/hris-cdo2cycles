import { Router } from 'express'
import {
  activateExam,
  createExam,
  createExamVersion,
  deleteExam,
  generateExamQuestions,
  getExam,
  listExamRoles,
  listExams,
  publishExam,
  updateExam,
} from '../controllers/adminExamController.js'
import { requireAuth, requireRole, requireStaff } from '../middleware/auth.js'
import { aiLimiter } from '../middleware/rateLimit.js'
import { MANAGER_ROLES } from '../config/roles.js'
import { asyncHandler } from '../utils/asyncHandler.js'

const router = Router()
const managers = requireRole(...MANAGER_ROLES)

router.use(requireAuth, requireStaff)
router.use(managers)

router.get('/roles', asyncHandler(listExamRoles))
router.get('/exams', asyncHandler(listExams))
router.post('/exams', asyncHandler(createExam))
router.get('/exams/:id', asyncHandler(getExam))
router.patch('/exams/:id', asyncHandler(updateExam))
router.post('/exams/:id/new-version', asyncHandler(createExamVersion))
router.delete('/exams/:id', asyncHandler(deleteExam))
router.post('/exams/:id/generate', aiLimiter, asyncHandler(generateExamQuestions))
router.post('/exams/:id/publish', managers, asyncHandler(publishExam))
router.post('/exams/:id/activate', managers, asyncHandler(activateExam))

export default router
