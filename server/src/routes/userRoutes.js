import { Router } from 'express';
import {
  deleteUser,
  getUser,
  listUsers,
  updateUser,
} from '../controllers/userController.js';
import { requireRole, verifyAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.use(requireDatabase, verifyAuth);

router.get('/', requireRole('admin'), listUsers);

router
  .route('/:id')
  .all(validateObjectId('id', 'User'))
  .get(getUser)
  .put(updateUser)
  .patch(updateUser)
  .delete(requireRole('admin'), deleteUser);

export default router;
