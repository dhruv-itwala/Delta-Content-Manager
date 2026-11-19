import express from 'express';
import {
  agencyLogin,
  addTeamMember,
  removeTeamMember,
} from '../controllers/agencyAuthController.js';

const router = express.Router();

// Agency Authentication (Agency ID + Password)
router.post('/login', agencyLogin);

// Agency Team Members
router.post('/:agencyId/team', addTeamMember);
router.delete('/:agencyId/team/:memberId', removeTeamMember);

export default router;

