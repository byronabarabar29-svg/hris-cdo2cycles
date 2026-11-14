import { Router } from 'express';
import {
  listJobs,
  getJob,
  createJob,
  updateJob,
  deleteJob,
} from '../controllers/jobController.js';
import { requireRole, verifyAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.use(requireDatabase);

router
  .route('/')
  .get(listJobs)
  .post(verifyAuth, requireRole('admin'), createJob);

router
  .route('/:id')
  .all(validateObjectId('id', 'Job'))
  .get(getJob)
  .put(verifyAuth, requireRole('admin'), updateJob)
  .patch(verifyAuth, requireRole('admin'), updateJob)
  .delete(verifyAuth, requireRole('admin'), deleteJob);

export default router;
