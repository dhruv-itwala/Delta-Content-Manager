import mongoose from 'mongoose';
import { contentService } from '../services/contentService.js';
import { ContentItem } from '../models/ContentItem.js';

export const getBrandContent = async (req, res) => {
  try {
    const { brandId } = req.params;
    const { month, year, planId, calendarPlanId } = req.query;
    let query = {};
    if (mongoose.isValidObjectId(brandId)) {
      query.brandId = { $in: [brandId, new mongoose.Types.ObjectId(brandId)] };
    } else {
      query.brandId = brandId;
    }

    if (month !== undefined && year !== undefined) {
      query.month = Number(month);
      query.year = Number(year);
    } else if (planId || calendarPlanId) {
      query.calendarPlanId = planId || calendarPlanId;
    }

    const content = await ContentItem.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: content.length, data: content });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve deliverables.', error: error.message });
  }
};

export const getUnscheduledContent = async (req, res) => {
  try {
    const { brandId } = req.params;
    const { planId } = req.query;

    if (!planId) {
      return res.status(400).json({ message: 'planId query param is required.' });
    }

    const unscheduled = await contentService.getUnscheduledBrandContent(brandId, planId);
    res.status(200).json({ success: true, count: unscheduled.length, data: unscheduled });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve unscheduled deliverables.', error: error.message });
  }
};

export const createDeliverable = async (req, res) => {
  try {
    const { organizationId, brandId, ...data } = req.body;
    const item = await contentService.createDeliverable({
      organizationId,
      brandId,
      data,
      userId: req.user._id,
    });
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create deliverable.', error: error.message });
  }
};

export const updateDeliverable = async (req, res) => {
  try {
    const item = await contentService.updateDeliverable(req.params.id, req.body, req.user._id);
    res.status(200).json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update deliverable.', error: error.message });
  }
};

export const deleteDeliverable = async (req, res) => {
  try {
    await contentService.deleteDeliverable(req.params.id, req.user._id);
    res.status(200).json({ success: true, message: 'Deliverable deleted successfully.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete deliverable.', error: error.message });
  }
};

