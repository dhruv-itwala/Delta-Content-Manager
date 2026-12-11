import express from 'express';
import {
  adminLogin,
  adminRefresh,
  adminLogout,
  getUsers,
  updateUserStatus,
  deleteUser,
} from '../controllers/adminController.js';
import { authenticate } from '../middleware/auth.js';
import { requirePlatformCapability } from '../middleware/tenantIsolation.js';
import { PLATFORM_CAPABILITIES } from '../config/permissions.js';
import { loginRateLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

// Super Admin Authentication & Session Management
router.post('/login', loginRateLimiter, adminLogin);
router.post('/refresh', loginRateLimiter, adminRefresh);
router.post('/logout', authenticate, adminLogout);

// User Access Request Management (Super Admin only)
router.get(
  '/users',
  authenticate,
  requirePlatformCapability(PLATFORM_CAPABILITIES.MANAGE_USERS),
  getUsers
);

router.patch(
  '/users/:id/status',
  authenticate,
  requirePlatformCapability(PLATFORM_CAPABILITIES.APPROVE_USER),
  updateUserStatus
);

router.delete(
  '/users/:id',
  authenticate,
  requirePlatformCapability(PLATFORM_CAPABILITIES.DELETE_USER),
  deleteUser
);

export default router;
