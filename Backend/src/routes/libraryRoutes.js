import express from 'express';
import { MediaAsset } from '../models/MediaAsset.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

// Get all library assets
router.get('/', async (req, res) => {
  try {
    const { organizationId, brandId, type, search } = req.query;
    const filter = {};

    if (organizationId) filter.organizationId = organizationId;
    if (brandId) {
      filter.$or = [{ brandId }, { brandId: null }]; // Brand-specific or shared agency assets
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
    const { organizationId, brandId, title, url, type = 'image', source = 'upload', tags = [] } = req.body;

    if (!organizationId || !url || !title) {
      return res.status(400).json({ message: 'organizationId, title, and url are required.' });
    }

    const asset = await MediaAsset.create({
      organizationId,
      brandId: brandId || null,
      title,
      url,
      type,
      source,
      tags,
      createdBy: req.user._id,
    });

    res.status(201).json({ success: true, data: asset });
  } catch (error) {
    res.status(500).json({ message: 'Failed to add asset to library.', error: error.message });
  }
});

// Delete asset
router.delete('/:id', async (req, res) => {
  try {
    await MediaAsset.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Asset deleted.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete asset.', error: error.message });
  }
});

export default router;

