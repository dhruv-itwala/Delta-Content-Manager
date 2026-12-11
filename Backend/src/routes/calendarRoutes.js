import express from 'express';
import {
  createPlan,
  getPlanAssignments,
} from '../controllers/calendarController.js';
import { authenticate } from '../middleware/auth.js';
import {
  requireCapability,
  requireBrandWorkspace,
  requireCalendarOwnership,
} from '../middleware/tenantIsolation.js';
import { TENANT_CAPABILITIES } from '../config/permissions.js';

const router = express.Router();

router.use(authenticate);

router.post(
  '/',
  requireCapability(TENANT_CAPABILITIES.SCHEDULE_CONTENT),
  requireBrandWorkspace,
  createPlan
);

router.get(
  '/:calendarId/assignments',
  requireCapability(TENANT_CAPABILITIES.VIEW_DELIVERABLE),
  requireCalendarOwnership,
  getPlanAssignments
);

export default router;
