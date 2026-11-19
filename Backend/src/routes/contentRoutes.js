import express from 'express';
import {
  createDeliverable,
  updateDeliverable,
  deleteDeliverable,
} from '../controllers/contentController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validate, createContentSchema } from '../validators/schemas.js';

const router = express.Router();

router.use(authenticate);

router.post('/', requireRole(['owner', 'admin', 'manager', 'designer']), validate(createContentSchema), createDeliverable);
router.patch('/:id', requireRole(['owner', 'admin', 'manager', 'designer']), updateDeliverable);
router.delete('/:id', requireRole(['owner', 'admin', 'manager']), deleteDeliverable);

export default router;

