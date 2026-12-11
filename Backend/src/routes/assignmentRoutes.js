import express from 'express';
import {
  getAssignments,
  scheduleAssignment,
  rescheduleAssignment,
  unassignAssignment,
  batchReorderFeed,
} from '../controllers/calendarController.js';
import { authenticate } from '../middleware/auth.js';
import {
  requireCapability,
  validateAssignmentIntegrity,
  requireAssignmentOwnership,
  validateBatchReorderIntegrity,
} from '../middleware/tenantIsolation.js';
import { TENANT_CAPABILITIES } from '../config/permissions.js';
import { validate, scheduleAssignmentSchema, reorderFeedSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  requireCapability(TENANT_CAPABILITIES.VIEW_DELIVERABLE),
  getAssignments
);

router.post(
  '/',
  requireCapability(TENANT_CAPABILITIES.SCHEDULE_CONTENT),
  validateAssignmentIntegrity,
  validate(scheduleAssignmentSchema),
  scheduleAssignment
);

router.patch(
  '/:assignmentId',
  requireCapability(TENANT_CAPABILITIES.RESCHEDULE_CONTENT),
  requireAssignmentOwnership,
  rescheduleAssignment
);

router.delete(
  '/:assignmentId',
  requireCapability(TENANT_CAPABILITIES.UNASSIGN_CONTENT),
  requireAssignmentOwnership,
  unassignAssignment
);

router.post(
  '/batch-reorder',
  requireCapability(TENANT_CAPABILITIES.REORDER_FEED),
  validateBatchReorderIntegrity,
  validate(reorderFeedSchema),
  batchReorderFeed
);

export default router;
