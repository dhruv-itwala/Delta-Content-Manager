import { ContentItem } from '../models/ContentItem.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { ActivityLog } from '../models/ActivityLog.js';

export const contentService = {
  async createDeliverable({ organizationId, brandId, data, userId }) {
    // Deduplication check: check if a deliverable with same brand, month, year, and title already exists
    if (brandId && data.title && data.month !== undefined && data.year !== undefined) {
      let query = {
        brandId,
        month: Number(data.month),
        year: Number(data.year),
        title: data.title,
      };
      if (data.suggestedDate) {
        query.suggestedDate = data.suggestedDate;
      }
      const existing = await ContentItem.findOne(query);
      if (existing) {
        if (data.caption !== undefined) existing.caption = data.caption;
        if (data.hashtags !== undefined) existing.hashtags = data.hashtags;
        if (data.media && data.media.length) existing.media = data.media;
        if (data.contentType) existing.contentType = data.contentType;
        if (data.status && existing.status !== 'scheduled') existing.status = data.status;
        await existing.save();
        return existing;
      }
    }

    const item = await ContentItem.create({
      organizationId,
      brandId,
      calendarPlanId: data.calendarPlanId || data.planId,
      month: data.month !== undefined ? Number(data.month) : undefined,
      year: data.year !== undefined ? Number(data.year) : undefined,
      title: data.title,
      contentType: data.contentType || 'single',
      media: data.media || [],
      caption: data.caption || '',
      hashtags: data.hashtags || [],
      status: data.status || 'unassigned',
      suggestedDate: data.suggestedDate || null,
      platform: 'instagram',
      createdBy: userId,
    });

    if (userId) {
      try {
        await ActivityLog.create({
          organizationId: organizationId || null,
          brandId: brandId || null,
          userId,
          action: 'CREATE_DELIVERABLE',
          entityType: 'content',
          entityId: item._id,
          details: { title: item.title, contentType: item.contentType },
        });
      } catch (logErr) {
        console.warn('[ActivityLog Notice]', logErr.message);
      }
    }

    return item;
  },

  async updateDeliverable(contentItemId, updates, userId) {
    const item = await ContentItem.findByIdAndUpdate(contentItemId, updates, { new: true });
    if (!item) throw new Error('Deliverable not found.');

    if (userId) {
      try {
        await ActivityLog.create({
          organizationId: item.organizationId || null,
          brandId: item.brandId || null,
          userId,
          action: 'UPDATE_DELIVERABLE',
          entityType: 'content',
          entityId: item._id,
        });
      } catch (logErr) {
        console.warn('[ActivityLog Notice]', logErr.message);
      }
    }

    return item;
  },

  async deleteDeliverable(contentItemId, userId) {
    const item = await ContentItem.findById(contentItemId);
    if (!item) throw new Error('Deliverable not found.');

    // Delete associated calendar assignments
    await CalendarAssignment.deleteMany({ contentItemId });
    await ContentItem.findByIdAndDelete(contentItemId);

    if (userId) {
      try {
        await ActivityLog.create({
          organizationId: item.organizationId || null,
          brandId: item.brandId || null,
          userId,
          action: 'DELETE_DELIVERABLE',
          entityType: 'content',
          entityId: contentItemId,
        });
      } catch (logErr) {
        console.warn('[ActivityLog Notice]', logErr.message);
      }
    }

    return { success: true };
  },

  async getBrandContent(brandId) {
    return await ContentItem.find({ brandId }).sort({ createdAt: -1 });
  },

  async getUnscheduledBrandContent(brandId, calendarPlanId) {
    const assignedItemIds = await CalendarAssignment.find({ calendarPlanId }).distinct('contentItemId');
    return await ContentItem.find({
      brandId,
      _id: { $nin: assignedItemIds },
    }).sort({ createdAt: -1 });
  },
};

