import { Router } from 'express';
import {
  listJobs,
  getJob,
  createJob,
  updateJob,
  deleteJob,
} from '../controllers/jobController.js';

const router = Router();

router.route('/').get(listJobs).post(createJob);
router.route('/:id').get(getJob).put(updateJob).delete(deleteJob);

export default router;
