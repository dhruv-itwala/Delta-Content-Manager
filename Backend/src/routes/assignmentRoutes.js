import express from 'express';
import {
  getAssignments,
  scheduleAssignment,
  rescheduleAssignment,
  unassignAssignment,
  batchReorderFeed,
} from '../controllers/calendarController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, scheduleAssignmentSchema, reorderFeedSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getAssignments);
router.post('/', requireRole(['owner', 'admin', 'manager']), validate(scheduleAssignmentSchema), scheduleAssignment);
router.patch('/:assignmentId', requireRole(['owner', 'admin', 'manager']), rescheduleAssignment);
router.delete('/:assignmentId', requireRole(['owner', 'admin', 'manager']), unassignAssignment);
router.post('/batch-reorder', requireRole(['owner', 'admin', 'manager']), validate(reorderFeedSchema), batchReorderFeed);

export default router;

