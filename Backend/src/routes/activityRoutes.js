import express from 'express';
import { ActivityLog } from '../models/ActivityLog.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

router.get('/', async (req, res) => {
  try {
    const { organizationId, brandId, limit = 50 } = req.query;
    const filter = {};
    if (organizationId) filter.organizationId = organizationId;
    if (brandId) filter.brandId = brandId;

    const logs = await ActivityLog.find(filter)
      .populate('userId', 'name email avatar')
      .sort({ createdAt: -1 })
      .limit(Number(limit));

    res.status(200).json({ success: true, count: logs.length, data: logs });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve activity logs.', error: error.message });
  }
});

export default router;

