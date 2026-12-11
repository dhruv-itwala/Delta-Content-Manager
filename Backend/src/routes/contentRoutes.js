import express from 'express';
import {
  createDeliverable,
  updateDeliverable,
  deleteDeliverable,
} from '../controllers/contentController.js';
import { authenticate } from '../middleware/auth.js';
import {
  requireCapability,
  requireBrandWorkspace,
  requireDeliverableOwnership,
} from '../middleware/tenantIsolation.js';
import { TENANT_CAPABILITIES } from '../config/permissions.js';
import { validate, createContentSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

// Deliverable creation requires brand context and capability
router.post(
  '/',
  requireCapability(TENANT_CAPABILITIES.CREATE_DELIVERABLE),
  requireBrandWorkspace,
  validate(createContentSchema),
  createDeliverable
);

// Deliverable editing and deletion requires scoped ownership check
router.patch(
  '/:id',
  requireCapability(TENANT_CAPABILITIES.EDIT_DELIVERABLE),
  requireDeliverableOwnership,
  updateDeliverable
);

router.delete(
  '/:id',
  requireCapability(TENANT_CAPABILITIES.DELETE_DELIVERABLE),
  requireDeliverableOwnership,
  deleteDeliverable
);

export default router;
