import { Router } from 'express';
import {
  deleteEmployee,
  editDetails,
  getAllEmployees,
  registerEmployee,
} from '../controllers/employeeController.js';
import { requireRole, verifyAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(verifyAuth, requireRole('admin'));

router
  .route('/')
  .get(getAllEmployees)
  .post(registerEmployee);

router
  .route('/:id')
  .put(editDetails)
  .patch(editDetails)
  .delete(deleteEmployee);

export default router;
