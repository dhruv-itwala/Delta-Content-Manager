import express from 'express';
import {
  agencyLogin,
  getTeamMembers,
  addTeamMember,
  updateTeamMember,
  removeTeamMember,
} from '../controllers/agencyAuthController.js';

const router = express.Router();

// Agency Authentication (Agency ID + Password)
router.post('/login', agencyLogin);

// Agency Team Members
router.get('/:agencyId/team', getTeamMembers);
router.post('/:agencyId/team', addTeamMember);
router.patch('/:agencyId/team/:memberId', updateTeamMember);
router.delete('/:agencyId/team/:memberId', removeTeamMember);

export default router;

