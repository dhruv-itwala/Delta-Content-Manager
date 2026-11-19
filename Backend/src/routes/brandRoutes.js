import express from 'express';
import { getBrands, createBrand, getBrandById, updateBrand, deleteBrand } from '../controllers/brandController.js';
import { getBrandContent, getUnscheduledContent } from '../controllers/contentController.js';
import { getBrandPlans } from '../controllers/calendarController.js';
import { authenticate, requireRole, requireBrandAccess } from '../middleware/auth.js';
import { validate, createBrandSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getBrands);
router.post('/', requireRole(['owner', 'admin']), validate(createBrandSchema), createBrand);
router.get('/:id', getBrandById);
router.patch('/:id', requireRole(['owner', 'admin', 'manager']), updateBrand);
router.delete('/:id', requireRole(['owner', 'admin']), deleteBrand);

// Nested endpoints from spec Section 8
// /api/brands/:brandId/content
router.get('/:brandId/content', requireBrandAccess, getBrandContent);
router.get('/:brandId/content/unscheduled', requireBrandAccess, getUnscheduledContent);

// /api/brands/:brandId/calendars
router.get('/:brandId/calendars', requireBrandAccess, getBrandPlans);

export default router;

