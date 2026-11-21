import { Router } from 'express';
import {
  createAdmin,
  deleteAdmin,
  getAdmin,
  listAdmins,
  updateAdmin,
} from '../controllers/adminController.js';
import { requireRole, verifyAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

// HR staff management. Mounted at both /api/admins and /api/employees.
router.use(requireDatabase, verifyAuth, requireRole('admin'));

router
  .route('/')
  .get(listAdmins)
  .post(createAdmin);

router
  .route('/:id')
  .all(validateObjectId('id', 'Admin'))
  .get(getAdmin)
  .put(updateAdmin)
  .patch(updateAdmin)
  .delete(deleteAdmin);

export default router;
