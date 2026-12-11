import express from 'express';
import {
  getBrands,
  createBrand,
  getBrandById,
  updateBrand,
  deleteBrand,
} from '../controllers/brandController.js';
import { getBrandContent, getUnscheduledContent } from '../controllers/contentController.js';
import { getBrandPlans } from '../controllers/calendarController.js';
import { authenticate } from '../middleware/auth.js';
import {
  requireCapability,
  requireBrandWorkspace,
} from '../middleware/tenantIsolation.js';
import { TENANT_CAPABILITIES } from '../config/permissions.js';
import { validate, createBrandSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

// Brand Management
router.get('/', requireCapability(TENANT_CAPABILITIES.VIEW_BRAND), getBrands);
router.post(
  '/',
  requireCapability(TENANT_CAPABILITIES.CREATE_BRAND),
  validate(createBrandSchema),
  createBrand
);
router.get('/:id', requireCapability(TENANT_CAPABILITIES.VIEW_BRAND), requireBrandWorkspace, getBrandById);
router.patch(
  '/:id',
  requireCapability(TENANT_CAPABILITIES.EDIT_BRAND_SETTINGS),
  requireBrandWorkspace,
  updateBrand
);
router.delete(
  '/:id',
  requireCapability(TENANT_CAPABILITIES.DELETE_BRAND),
  requireBrandWorkspace,
  deleteBrand
);

// Nested endpoints
router.get(
  '/:brandId/content',
  requireCapability(TENANT_CAPABILITIES.VIEW_DELIVERABLE),
  requireBrandWorkspace,
  getBrandContent
);
router.get(
  '/:brandId/content/unscheduled',
  requireCapability(TENANT_CAPABILITIES.VIEW_DELIVERABLE),
  requireBrandWorkspace,
  getUnscheduledContent
);
router.get(
  '/:brandId/calendars',
  requireCapability(TENANT_CAPABILITIES.VIEW_DELIVERABLE),
  requireBrandWorkspace,
  getBrandPlans
);

export default router;
