import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  login,
  logout,
  me,
  refresh,
  register,
} from '../controllers/authController.js';
import { verifyAuth } from '../middleware/authMiddleware.js';
import { requireDatabase } from '../middleware/requireDatabase.js';
import { applyFilesUpload } from '../middleware/upload.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many applications from this connection. Try again later.' },
});

router.post('/register', requireDatabase, registerLimiter, applyFilesUpload, register);
// login, refresh and me check the database themselves (see authController and
// verifyAuth) so the dev-only local admin can sign in while MongoDB is down.
router.post('/login', loginLimiter, login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', verifyAuth, me);

export default router;
