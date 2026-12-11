import mongoose from 'mongoose';
import { Brand } from '../models/Brand.js';
import { CalendarPlan } from '../models/CalendarPlan.js';
import { ContentItem } from '../models/ContentItem.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { MediaAsset } from '../models/MediaAsset.js';
import { getAccessibleBrandIds } from '../middleware/tenantIsolation.js';

export const getBrands = async (req, res) => {
  try {
    const accessibleBrandIds = await getAccessibleBrandIds(req.user, req);

    if (!accessibleBrandIds || accessibleBrandIds.length === 0) {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }

    const brands = await Brand.find({
      _id: { $in: accessibleBrandIds },
      isActive: true,
      isDeleting: { $ne: true },
    }).sort({ createdAt: 1 });

    const currentUserId = String(req.user?._id || '');
    const brandData = brands.map((b) => {
      const obj = b.toObject();
      obj.isOwner = Boolean(b.ownerId && String(b.ownerId) === currentUserId);
      return obj;
    });

    res.status(200).json({ success: true, count: brandData.length, data: brandData });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve brands.', error: error.message });
  }
};

export const createBrand = async (req, res) => {
  try {
    const {
      name,
      handle,
      brandEmail,
      tagline,
      bio,
      avatar,
      coverImage,
      googleDriveLink,
    } = req.body;

    const ownerId = req.user?._id;
    if (!ownerId) {
      return res.status(401).json({ success: false, message: 'User authentication required to create a brand.' });
    }

    const cleanHandle = (handle || '').trim().replace(/^@/, '');
    const cleanSlug = cleanHandle || (name || 'brand').toLowerCase().replace(/[^a-z0-9]/g, '-');

    const brand = await Brand.create({
      ownerId,
      brandEmail: (brandEmail || '').trim().toLowerCase(),
      name,
      handle: `@${cleanHandle}`,
      slug: cleanSlug,
      tagline: tagline || '',
      bio: bio || '',
      avatar: avatar || '',
      coverImage: coverImage || '',
      googleDriveLink: googleDriveLink || '',
      isActive: true,
      isDeleting: false,
    });

    const now = new Date();
    await CalendarPlan.create({
      brandId: brand._id,
      title: `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()} Content Plan`,
      month: now.getMonth(),
      year: now.getFullYear(),
      status: 'active',
    });

    const brandObj = brand.toObject();
    brandObj.isOwner = true;

    res.status(201).json({ success: true, data: brandObj });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create brand.', error: error.message });
  }
};

export const updateBrand = async (req, res) => {
  try {
    const brandId = req.brandId || req.params.id;

    delete req.body.ownerId;
    delete req.body._id;
    delete req.body.isDeleting;

    if (req.body.handle) {
      req.body.handle = `@${req.body.handle.replace(/^@/, '')}`;
    }
    if (req.body.brandEmail !== undefined) {
      req.body.brandEmail = String(req.body.brandEmail || '').trim().toLowerCase();
    }

    const brand = await Brand.findOneAndUpdate(
      { _id: brandId, isActive: true, isDeleting: { $ne: true } },
      req.body,
      { new: true }
    );

    if (!brand) return res.status(404).json({ success: false, message: 'Brand not found.' });

    const brandObj = brand.toObject();
    brandObj.isOwner = Boolean(brand.ownerId && String(brand.ownerId) === String(req.user?._id));
    res.status(200).json({ success: true, data: brandObj });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update brand.', error: error.message });
  }
};

export const getBrandById = async (req, res) => {
  try {
    const brandId = req.brandId || req.params.id;
    const brand = await Brand.findOne({ _id: brandId, isActive: true, isDeleting: { $ne: true } });
    if (!brand) return res.status(404).json({ success: false, message: 'Brand not found.' });

    const brandObj = brand.toObject();
    brandObj.isOwner = Boolean(brand.ownerId && String(brand.ownerId) === String(req.user?._id));
    res.status(200).json({ success: true, data: brandObj });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch brand.', error: error.message });
  }
};

export async function executeAsynchronousBrandCleanup(brandId) {
  const BATCH_SIZE = 1000;
  let hasMore = true;

  const existing = await Brand.findById(brandId);
  if (!existing) {
    return { success: true, verified: true, notFound: true };
  }

  await Brand.findByIdAndUpdate(brandId, { isActive: false, isDeleting: true });

  while (hasMore) {
    const items = await ContentItem.find({ brandId }).select('_id').limit(BATCH_SIZE);
    if (!items || items.length === 0) {
      hasMore = false;
      break;
    }
    const ids = items.map((i) => i._id);
    await ContentItem.deleteMany({ _id: { $in: ids } });
  }

  await CalendarAssignment.deleteMany({ brandId });
  await CalendarPlan.deleteMany({ brandId });
  await ActivityLog.deleteMany({ brandId });
  await MediaAsset.deleteMany({ brandId });

  const [remContent, remAssignments, remPlans, remMedia, remActivity] = await Promise.all([
    ContentItem.countDocuments({ brandId }),
    CalendarAssignment.countDocuments({ brandId }),
    CalendarPlan.countDocuments({ brandId }),
    MediaAsset.countDocuments({ brandId }),
    ActivityLog.countDocuments({ brandId }),
  ]);

  if (remContent + remAssignments + remPlans + remMedia + remActivity === 0) {
    await Brand.findByIdAndDelete(brandId);
    return { success: true, verified: true };
  }

  return { success: false };
}

export async function resumePendingBrandDeletions() {
  try {
    const deletingBrands = await Brand.find({ isDeleting: true }).select('_id name');
    for (const b of deletingBrands) {
      executeAsynchronousBrandCleanup(b._id).catch((err) =>
        console.error(`[Startup Recovery Error] Failed deletion for ${b._id}:`, err.message)
      );
    }
  } catch (err) {
    console.warn('[Startup Recovery Notice]', err.message);
  }
}

export async function executeTransactionalBrandDelete(brandId) {
  const lockedBrand = await Brand.findOneAndUpdate(
    { _id: brandId, isDeleting: { $ne: true } },
    { $set: { isActive: false, isDeleting: true } },
    { new: true }
  );

  if (!lockedBrand) {
    const existing = await Brand.findById(brandId);
    if (!existing) return { success: false, notFound: true, alreadyDeleted: true };
    return {
      success: true,
      isAsync: false,
      inProgress: true,
      brandName: existing.name,
      message: 'Brand deletion already in progress.',
    };
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    await CalendarAssignment.deleteMany({ brandId }, { session });
    await ContentItem.deleteMany({ brandId }, { session });
    await CalendarPlan.deleteMany({ brandId }, { session });
    await ActivityLog.deleteMany({ brandId }, { session });
    await MediaAsset.deleteMany({ brandId }, { session });
    await Brand.deleteOne({ _id: brandId }, { session });
    await session.commitTransaction();
    return { success: true, isAsync: false, brandName: lockedBrand.name };
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

export const deleteBrand = async (req, res) => {
  try {
    const brandId = req.brandId || req.params.id;
    if (!brandId) {
      return res.status(400).json({ success: false, message: 'Brand ID is required.' });
    }

    const result = await executeTransactionalBrandDelete(brandId);
    if (result.notFound) {
      return res.status(404).json({ success: false, message: 'Brand not found.' });
    }

    res.status(200).json({
      success: true,
      message: `Brand "${result.brandName}" and all associated data deleted successfully.`,
    });
  } catch (error) {
    console.error('[deleteBrand error]', error);
    res.status(500).json({ message: 'Failed to delete brand.', error: error.message });
  }
};
