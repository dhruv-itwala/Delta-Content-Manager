import express from 'express';
import { ActivityLog } from '../models/ActivityLog.js';
import { authenticate } from '../middleware/auth.js';
import { getAccessibleBrandIds } from '../middleware/tenantIsolation.js';

const router = express.Router();

router.use(authenticate);

router.get('/', async (req, res) => {
  try {
    const accessibleBrandIds = await getAccessibleBrandIds(req.user, req);
    const { brandId, limit = 50 } = req.query;
    const filter = {};

    if (brandId) {
      const accessibleSet = new Set(accessibleBrandIds.map(String));
      if (!accessibleSet.has(String(brandId))) {
        return res.status(200).json({ success: true, count: 0, data: [] });
      }
      filter.brandId = brandId;
    } else if (accessibleBrandIds && accessibleBrandIds.length > 0) {
      filter.brandId = { $in: accessibleBrandIds };
    } else {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }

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
