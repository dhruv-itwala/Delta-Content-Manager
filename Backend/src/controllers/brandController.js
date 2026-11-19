import mongoose from 'mongoose';
import { Brand } from '../models/Brand.js';
import { CalendarPlan } from '../models/CalendarPlan.js';
import { ContentItem } from '../models/ContentItem.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { isEncrypted, encryptString } from '../services/encryptionService.js';

export const getBrands = async (req, res) => {
  try {
    const rawId = req.agency?._id || req.user?.agencyId || req.user?._id || req.query.organizationId;
    let filter = { isActive: true };

    if (rawId && rawId !== 'default_org') {
      const idStr = String(rawId);
      const orConditions = [
        { agencyId: idStr },
        { organizationId: idStr },
      ];
      if (mongoose.isValidObjectId(idStr)) {
        orConditions.push({ agencyId: new mongoose.Types.ObjectId(idStr) });
        orConditions.push({ organizationId: new mongoose.Types.ObjectId(idStr) });
      }
      if (req.agency?.agencyId) {
        orConditions.push({ agencyId: req.agency.agencyId });
      }
      filter.$or = orConditions;
    }

    const brands = await Brand.find(filter).sort({ createdAt: 1 });
    res.status(200).json({ success: true, count: brands.length, data: brands });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve brands.', error: error.message });
  }
};

export const createBrand = async (req, res) => {
  try {
    const {
      organizationId,
      name,
      handle,
      tagline,
      bio,
      avatar,
      coverImage,
      googleDriveLink,
      googleSheetLink,
      googleApiKey,
      googleServiceAccountJson,
      googleServiceAccountEmail,
    } = req.body;

    const agencyRef = req.agency?._id || req.user?.agencyId || req.user?._id;
    const orgId = organizationId || agencyRef || 'default_org';
    const cleanHandle = (handle || '').trim().replace(/^@/, '');
    const cleanSlug = cleanHandle || (name || 'brand').toLowerCase().replace(/[^a-z0-9]/g, '-');

    const brand = await Brand.create({
      organizationId: orgId,
      agencyId: agencyRef,
      name,
      handle: `@${cleanHandle}`,
      slug: cleanSlug,
      tagline: tagline || '',
      bio: bio || '',
      avatar: avatar || '',
      coverImage: coverImage || '',
      googleDriveLink: googleDriveLink || '',
      googleSheetLink: googleSheetLink || '',
      googleApiKey: googleApiKey || '',
      googleServiceAccountJson: googleServiceAccountJson || '',
      googleServiceAccountEmail: googleServiceAccountEmail || '',
    });

    // Automatically create initial active content plan for the brand
    const now = new Date();
    await CalendarPlan.create({
      organizationId: orgId,
      agencyId: agencyRef,
      brandId: brand._id,
      title: `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()} Content Plan`,
      month: now.getMonth(),
      year: now.getFullYear(),
      status: 'active',
    });

    res.status(201).json({ success: true, data: brand });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create brand.', error: error.message });
  }
};

export const updateBrand = async (req, res) => {
  try {
    if (req.body.handle) {
      req.body.handle = `@${req.body.handle.replace(/^@/, '')}`;
    }
    if (req.body.googleServiceAccountJson && !isEncrypted(req.body.googleServiceAccountJson)) {
      req.body.googleServiceAccountJson = encryptString(req.body.googleServiceAccountJson);
    }
    if (req.body.googleApiKey && !isEncrypted(req.body.googleApiKey)) {
      req.body.googleApiKey = encryptString(req.body.googleApiKey);
    }

    const idOrSlug = req.params.id;
    let brand = null;
    if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
      brand = await Brand.findByIdAndUpdate(idOrSlug, req.body, { new: true });
    }
    if (!brand) {
      brand = await Brand.findOneAndUpdate(
        { $or: [{ slug: idOrSlug }, { handle: idOrSlug }] },
        req.body,
        { new: true }
      );
    }
    if (!brand) return res.status(404).json({ message: 'Brand not found.' });
    res.status(200).json({ success: true, data: brand });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update brand.', error: error.message });
  }
};

export const getBrandById = async (req, res) => {
  try {
    const idOrSlug = req.params.id;
    let brand = null;
    if (idOrSlug.match(/^[0-9a-fA-F]{24}$/)) {
      brand = await Brand.findById(idOrSlug);
    }
    if (!brand) {
      brand = await Brand.findOne({ slug: idOrSlug, isActive: true });
    }
    if (!brand) return res.status(404).json({ message: 'Brand not found.' });

    res.status(200).json({ success: true, data: brand });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch brand.', error: error.message });
  }
};

export const deleteBrand = async (req, res) => {
  try {
    const idOrSlug = req.params.id;
    let brand = null;

    if (mongoose.Types.ObjectId.isValid(idOrSlug)) {
      brand = await Brand.findByIdAndDelete(idOrSlug);
    }

    if (!brand) {
      brand = await Brand.findOneAndDelete({
        $or: [{ slug: idOrSlug }, { handle: idOrSlug }, { name: idOrSlug }],
      });
    }

    if (!brand) {
      // Also try raw _id match if stored as string
      brand = await Brand.findOneAndDelete({ _id: idOrSlug });
    }

    if (!brand) {
      return res.status(404).json({ success: false, message: 'Brand not found.' });
    }

    // Cascade delete plans, assignments, deliverables for this brand
    const bId = brand._id;
    await CalendarPlan.deleteMany({ $or: [{ brandId: bId }, { brandId: idOrSlug }] });
    await ContentItem.deleteMany({ $or: [{ brandId: bId }, { brandId: idOrSlug }] });
    await CalendarAssignment.deleteMany({ $or: [{ brandId: bId }, { brandId: idOrSlug }] });

    res.status(200).json({ success: true, message: `Brand "${brand.name}" deleted successfully.` });
  } catch (error) {
    console.error('[deleteBrand error]', error);
    res.status(500).json({ success: false, message: 'Failed to delete brand.', error: error.message });
  }
};

