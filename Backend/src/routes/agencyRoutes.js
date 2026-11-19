import express from 'express';
import {
  agencyLogin,
  getTeamMembers,
  addTeamMember,
  updateTeamMember,
  removeTeamMember,
} from '../controllers/agencyAuthController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

// Agency Authentication (Email + Password)
router.post('/login', agencyLogin);

// Agency Team Members
router.get('/:agencyId/team', authenticate, getTeamMembers);
router.post('/:agencyId/team', authenticate, requireRole(['owner', 'admin']), addTeamMember);
router.patch('/:agencyId/team/:memberId', authenticate, requireRole(['owner', 'admin']), updateTeamMember);
router.delete('/:agencyId/team/:memberId', authenticate, requireRole(['owner', 'admin']), removeTeamMember);

export default router;

