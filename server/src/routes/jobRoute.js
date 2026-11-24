import { Router } from 'express';
import {
  createJob,
  deleteJob,
  getJob,
  listJobs,
  updateJob,
} from '../controllers/jobController.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', listJobs);
router.post('/', requireAuth, requireAdmin, createJob);
router.get('/:id', getJob);
router.put('/:id', requireAuth, requireAdmin, updateJob);
router.patch('/:id', requireAuth, requireAdmin, updateJob);
router.delete('/:id', requireAuth, requireAdmin, deleteJob);

export default router;
