import { Router } from 'express';
import {
  createApplication,
  deleteApplication,
  downloadAttachment,
  downloadResume,
  getApplication,
  listApplications,
  updateApplication,
} from '../controllers/applicationController.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = Router();

const applyUpload = upload.fields([
  { name: 'resume', maxCount: 1 },
  { name: 'additionalFiles', maxCount: 3 },
]);

const adminOnly = [requireAuth, requireAdmin];

router.post('/', applyUpload, createApplication);
router.get('/', ...adminOnly, listApplications);
router.get('/:id/resume', ...adminOnly, downloadResume);
router.get('/:id/files/:index', ...adminOnly, downloadAttachment);
router.get('/:id', ...adminOnly, getApplication);
router.put('/:id', ...adminOnly, updateApplication);
router.patch('/:id', ...adminOnly, updateApplication);
router.delete('/:id', ...adminOnly, deleteApplication);

export default router;
