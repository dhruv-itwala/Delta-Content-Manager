import express from 'express';
import {
  createPlan,
  getPlanAssignments,
} from '../controllers/calendarController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

router.post('/', requireRole(['owner', 'admin', 'manager']), createPlan);
router.get('/:calendarId/assignments', getPlanAssignments);

export default router;

