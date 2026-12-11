import express from 'express';
import { MediaAsset } from '../models/MediaAsset.js';
import { Brand } from '../models/Brand.js';
import { recordSystemIncident } from '../models/SystemIncident.js';
import { authenticate } from '../middleware/auth.js';
import { getAccessibleBrandIds } from '../middleware/tenantIsolation.js';

const router = express.Router();

router.use(authenticate);

// Get all library assets
router.get('/', async (req, res) => {
  try {
    const accessibleBrandIds = await getAccessibleBrandIds(req.user, req);
    const { brandId, type, search } = req.query;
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

    if (type && type !== 'all') filter.type = type;
    if (search) {
      filter.title = { $regex: search, $options: 'i' };
    }

    const assets = await MediaAsset.find(filter).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: assets.length, data: assets });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve media library.', error: error.message });
  }
});

// Add asset to library
router.post('/', async (req, res) => {
  try {
    const accessibleBrandIds = await getAccessibleBrandIds(req.user, req);
    const { brandId, title, url, type = 'image', source = 'upload', tags = [] } = req.body;

    if (!url || !title) {
      return res.status(400).json({ message: 'Title and url are required.' });
    }

    if (brandId) {
      const accessibleSet = new Set(accessibleBrandIds.map(String));
      if (!accessibleSet.has(String(brandId))) {
        return res.status(403).json({ message: 'Access denied for specified brand.' });
      }
      const targetBrand = await Brand.findById(brandId).select('isActive isDeleting');
      if (!targetBrand || !targetBrand.isActive || targetBrand.isDeleting) {
        return res.status(403).json({ message: 'Cannot add asset: Brand is inactive or in deleting status.' });
      }
    }

    const asset = await MediaAsset.create({
      agencyId: req.user.agencyId,
      organizationId: req.user.agencyId,
      brandId: brandId || null,
      title,
      url,
      type,
      source,
      tags,
      createdBy: req.user._id,
    });

    // Post-write fence: verify Brand did not enter deleting status during upload
    if (brandId) {
      const postCheck = await Brand.findById(brandId).select('isActive isDeleting');
      if (!postCheck || !postCheck.isActive || postCheck.isDeleting) {
        let rolledBack = false;
        let rollbackError = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const delRes = await MediaAsset.deleteOne({ _id: asset._id });
            if (delRes.deletedCount === 1) {
              rolledBack = true;
              break;
            }
            const stillExists = await MediaAsset.findById(asset._id);
            if (!stillExists) {
              rolledBack = true;
              break;
            }
          } catch (delErr) {
            rollbackError = delErr;
            await new Promise((r) => setTimeout(r, attempt * 50));
          }
        }

        if (!rolledBack) {
          const errorMsg = rollbackError ? rollbackError.message : 'Delete returned 0 deletedCount and asset remains';
          await recordSystemIncident({
            incidentType: 'COMPENSATION_FAILURE',
            severity: 'CRITICAL',
            brandId: String(brandId),
            entityType: 'media',
            entityId: asset._id,
            error: errorMsg,
            details: { title, url, brandId: String(brandId) },
          });
          return res.status(500).json({
            message: `Brand entered deleting status, and asset compensating rollback failed: ${errorMsg}`,
          });
        }

        return res.status(403).json({ message: 'Upload aborted: Brand entered deleting status during creation.' });
      }
    }

    res.status(201).json({ success: true, data: asset });
  } catch (error) {
    res.status(500).json({ message: 'Failed to add asset to library.', error: error.message });
  }
});

// Delete asset (strictly scoped)
router.delete('/:id', async (req, res) => {
  try {
    const accessibleBrandIds = await getAccessibleBrandIds(req.user, req);
    const asset = await MediaAsset.findOneAndDelete({
      _id: req.params.id,
      brandId: { $in: accessibleBrandIds },
    });

    if (!asset) {
      return res.status(404).json({ message: 'Asset not found or access denied.' });
    }

    res.status(200).json({ success: true, message: 'Asset deleted.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete asset.', error: error.message });
  }
});

export default router;
