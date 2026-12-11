import express from 'express';
import {
  googleLogin,
  refreshAuthToken,
  logout,
  getMe,
} from '../controllers/authController.js';
import { authenticate, optionalAuthenticate } from '../middleware/auth.js';
import { loginRateLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post('/google', loginRateLimiter, googleLogin);
router.post('/refresh', loginRateLimiter, refreshAuthToken);
router.post('/logout', optionalAuthenticate, logout);
router.get('/me', authenticate, getMe);

export default router;
