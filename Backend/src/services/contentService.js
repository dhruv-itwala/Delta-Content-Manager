import { ContentItem } from '../models/ContentItem.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { ActivityLog } from '../models/ActivityLog.js';

export const contentService = {
  async createDeliverable({ organizationId, brandId, data, userId }) {
    const item = await ContentItem.create({
      organizationId,
      brandId,
      title: data.title,
      contentType: data.contentType || 'single',
      media: data.media || [],
      caption: data.caption || '',
      hashtags: data.hashtags || [],
      status: data.status || 'draft',
      platform: 'instagram',
      createdBy: userId,
    });

    if (userId) {
      await ActivityLog.create({
        organizationId,
        brandId,
        userId,
        action: 'CREATE_DELIVERABLE',
        entityType: 'content',
        entityId: item._id,
        details: { title: item.title, contentType: item.contentType },
      });
    }

    return item;
  },

  async updateDeliverable(contentItemId, updates, userId) {
    const item = await ContentItem.findByIdAndUpdate(contentItemId, updates, { new: true });
    if (!item) throw new Error('Deliverable not found.');

    if (userId) {
      await ActivityLog.create({
        organizationId: item.organizationId,
        brandId: item.brandId,
        userId,
        action: 'UPDATE_DELIVERABLE',
        entityType: 'content',
        entityId: item._id,
      });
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
      await ActivityLog.create({
        organizationId: item.organizationId,
        brandId: item.brandId,
        userId,
        action: 'DELETE_DELIVERABLE',
        entityType: 'content',
        entityId: contentItemId,
      });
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

