import mongoose from 'mongoose';
import { ContentItem } from '../models/ContentItem.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Brand } from '../models/Brand.js';
import { recordSystemIncident } from '../models/SystemIncident.js';

export const contentService = {
  async createDeliverable({ organizationId, brandId, data, userId }) {
    // 1. Atomic Pre-write check: Prohibit writes to brands in deleting status or inactive
    if (brandId && mongoose.connection.readyState === 1) {
      try {
        const brand = await Brand.findById(brandId).select('_id isActive isDeleting');
        if (!brand || brand.isDeleting || brand.isActive === false) {
          throw new Error(`Cannot create deliverable: Brand "${brandId}" is in deleting status.`);
        }
      } catch (checkErr) {
        if (checkErr.message.includes('deleting status')) throw checkErr;
      }
    }

    const isGoogleSheets = data.source === 'google-sheets';
    const sourceSheetId = data.sourceSheetId || null;
    const sourceRowId = data.sourceRowId || null;

    // Phase 4: Handle Google Sheets sync deduplication & conflict resolution
    if (isGoogleSheets && sourceSheetId && sourceRowId) {
      const existing = await ContentItem.findOne({
        brandId,
        source: 'google-sheets',
        sourceSheetId,
        sourceRowId,
      });

      if (existing) {
        // Stale Overwrite Protection: skip if incoming sync timestamp is older than existing sync
        if (
          data.syncTimestamp &&
          existing.lastSyncedFromSheetAt &&
          new Date(data.syncTimestamp) < new Date(existing.lastSyncedFromSheetAt)
        ) {
          return existing;
        }

        // Conflict Resolution: Field-level dirty tracking preservation
        const dirtyFields = new Set(existing.locallyEditedFields || []);
        // Legacy compatibility: If flagged as locally edited without dirtyFields populated, preserve core user-crafted fields
        if (existing.isLocallyEdited && dirtyFields.size === 0) {
          dirtyFields.add('title');
          dirtyFields.add('caption');
          dirtyFields.add('hashtags');
          dirtyFields.add('media');
        }

        // Apply spreadsheet updates ONLY to non-dirty fields
        if (!dirtyFields.has('title') && data.title) existing.title = data.title;
        if (!dirtyFields.has('contentType') && data.contentType) existing.contentType = data.contentType;
        if (!dirtyFields.has('caption') && data.caption !== undefined) existing.caption = data.caption;
        if (!dirtyFields.has('hashtags') && data.hashtags !== undefined) existing.hashtags = data.hashtags;
        if (!dirtyFields.has('media') && data.media && data.media.length) existing.media = data.media;
        if (!dirtyFields.has('suggestedDate') && data.suggestedDate !== undefined) existing.suggestedDate = data.suggestedDate;
        if (data.status && existing.status !== 'scheduled') existing.status = data.status;

        existing.lastSyncedFromSheetAt = new Date();
        existing.syncVersion = (existing.syncVersion || 1) + 1;
        await existing.save();
        return existing;
      }
    }

    // For manual posts (or new sheet items): create fresh document
    // Allows manual posts with identical titles to coexist without collisions!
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
      platform: Array.isArray(data.platforms) && data.platforms[0] ? data.platforms[0] : 'instagram',
      platforms: Array.isArray(data.platforms) && data.platforms.length > 0 ? data.platforms : ['instagram'],
      source: data.source || 'manual',
      sourceSheetId: isGoogleSheets ? sourceSheetId : null,
      sourceRowId: isGoogleSheets ? sourceRowId : null,
      lastSyncedFromSheetAt: isGoogleSheets ? new Date() : null,
      isLocallyEdited: data.isLocallyEdited || false,
      syncVersion: 1,
      createdBy: userId,
    });

    // 2. Atomic Post-write fence: verify Brand did NOT enter deleting status while write was executing
    if (brandId && mongoose.connection.readyState === 1) {
      try {
        const postCheckBrand = await Brand.findById(brandId).select('_id isActive isDeleting');
        if (!postCheckBrand || postCheckBrand.isDeleting || postCheckBrand.isActive === false) {
          // Durable compensating rollback with retries - strictly verify child absence
          let rolledBack = false;
          let rollbackError = null;
          for (let attempt = 1; attempt <= 3; attempt++) {
            try {
              const delRes = await ContentItem.deleteOne({ _id: item._id });
              if (delRes.deletedCount === 1) {
                rolledBack = true;
                break;
              }
              // If deletedCount === 0, query original document to confirm absence
              const stillExists = await ContentItem.findById(item._id);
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
            const errorMsg = rollbackError ? rollbackError.message : 'Delete returned 0 deletedCount and child document remains in database';
            console.error(
              `[CRITICAL INTEGRITY INCIDENT] Post-write fence compensation failed to purge child item ${item._id} for deleting brand ${brandId}: ${errorMsg}`
            );
            // Durably record system incident independent of brand deletion cascade
            await recordSystemIncident({
              incidentType: 'COMPENSATION_FAILURE',
              severity: 'CRITICAL',
              brandId: String(brandId),
              organizationId: organizationId ? String(organizationId) : null,
              entityType: 'content',
              entityId: item._id,
              error: errorMsg,
              details: { title: item.title, brandId: String(brandId) },
            });
            if (userId) {
              await ActivityLog.create({
                organizationId: organizationId || null,
                brandId: brandId || null,
                userId,
                action: 'INTEGRITY_COMPENSATION_FAILURE',
                entityType: 'content',
                entityId: item._id,
                details: { error: errorMsg, brandId: String(brandId) },
              }).catch(() => {});
            }
            throw new Error(
              `Write aborted by deletion fence: Brand "${brandId}" entered deleting status, AND compensating rollback failed: ${errorMsg}`
            );
          }

          throw new Error(`Write aborted by deletion fence: Brand "${brandId}" entered deleting status during creation.`);
        }
      } catch (fenceErr) {
        if (fenceErr.message.includes('deletion fence') || fenceErr.message.includes('deleting status')) {
          throw fenceErr;
        }
      }
    }

    if (userId) {
      try {
        await ActivityLog.create({
          organizationId: organizationId || null,
          brandId: brandId || null,
          userId,
          action: 'CREATE_DELIVERABLE',
          entityType: 'content',
          entityId: item._id,
          details: { title: item.title, contentType: item.contentType, source: item.source },
        });
      } catch (logErr) {
        console.warn('[ActivityLog Notice]', logErr.message);
      }
    }

    return item;
  },

  async updateDeliverable(contentItemId, updates, userId) {
    const patch = { ...updates };
    const trackableFields = ['title', 'caption', 'hashtags', 'media', 'suggestedDate', 'contentType', 'platforms'];
    const dirtyDetected = [];

    for (const f of trackableFields) {
      if (patch[f] !== undefined) {
        dirtyDetected.push(f);
      }
    }

    if (dirtyDetected.length > 0) {
      patch.isLocallyEdited = true;
    }

    const item = await ContentItem.findById(contentItemId);
    if (!item) throw new Error('Deliverable not found.');

    if (dirtyDetected.length > 0) {
      const existingDirty = new Set(item.locallyEditedFields || []);
      for (const f of dirtyDetected) existingDirty.add(f);
      patch.locallyEditedFields = Array.from(existingDirty);
    }

    Object.assign(item, patch);
    await item.save();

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
