import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createApplication,
  deleteApplication,
  downloadApplicationFile,
  getApplication,
  listApplications,
  myApplications,
  updateApplication,
} from '../controllers/applicationController.js';
import { optionalAuth, requireRole, verifyAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { validateObjectId } from '../middleware/validateObjectId.js';
import { applyFilesUpload } from '../middleware/upload.js';

const router = Router();

router.use(requireDatabase);

const applyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many applications from this connection. Try again later.' },
});

// Public: a new application (optionally with résumé and attachments).
router.post('/', applyLimiter, optionalAuth, applyFilesUpload, createApplication);

// Signed-in applicants and HR. `mine` must precede `/:id`.
router.get('/mine', verifyAuth, myApplications);
router.get('/:id/resume', validateObjectId('id', 'Application'), verifyAuth, downloadApplicationFile('resume'));
router.get('/:id/files/:index', validateObjectId('id', 'Application'), verifyAuth, downloadApplicationFile('additional'));

// Everything else on the board is HR-only for writes, owner-or-HR for reads.
router
  .route('/')
  .get(verifyAuth, requireRole('admin'), listApplications);

router
  .route('/:id')
  .all(validateObjectId('id', 'Application'))
  .get(verifyAuth, getApplication)
  .put(verifyAuth, requireRole('admin'), updateApplication)
  .patch(verifyAuth, requireRole('admin'), updateApplication)
  .delete(verifyAuth, requireRole('admin'), deleteApplication);

export default router;
