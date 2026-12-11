import mongoose from 'mongoose';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { ContentItem } from '../models/ContentItem.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Brand } from '../models/Brand.js';
import { recordSystemIncident } from '../models/SystemIncident.js';

export const calendarService = {
  // Schedule a deliverable into a calendar date
  async scheduleDeliverable({ organizationId, brandId, calendarPlanId, contentItemId, scheduledDate, publishTime = '12:00', userId }) {
    // 1. Atomic Pre-write check: Prohibit writes to brands in deleting status or inactive
    if (brandId && mongoose.connection.readyState === 1) {
      try {
        const brand = await Brand.findById(brandId).select('_id isActive isDeleting');
        if (!brand || brand.isDeleting || brand.isActive === false) {
          throw new Error(`Cannot schedule deliverable: Brand "${brandId}" is in deleting status.`);
        }
      } catch (checkErr) {
        if (checkErr.message.includes('deleting status')) throw checkErr;
      }
    }

    // Check if deliverable already assigned in this plan or brand
    let assignment = await CalendarAssignment.findOne({
      $or: [
        { calendarPlanId, contentItemId },
        { brandId, contentItemId },
        ...(contentItemId ? [{ brandId, contentItemId: contentItemId.toString() }] : []),
      ],
    });

    if (assignment) {
      assignment.scheduledDate = scheduledDate;
      assignment.publishTime = publishTime;
      assignment.status = 'assigned';
      await assignment.save();
    } else {
      // Find count of existing assignments to set sequence position
      const count = await CalendarAssignment.countDocuments({ calendarPlanId });
      assignment = await CalendarAssignment.create({
        organizationId,
        brandId,
        calendarPlanId,
        contentItemId,
        scheduledDate,
        publishTime,
        sequencePosition: count + 1,
        status: 'assigned',
      });
    }

    // 2. Atomic Post-write fence: verify Brand did NOT enter deleting status while write was executing
    if (brandId && mongoose.connection.readyState === 1) {
      try {
        const postCheckBrand = await Brand.findById(brandId).select('_id isActive isDeleting');
        if (!postCheckBrand || postCheckBrand.isDeleting || postCheckBrand.isActive === false) {
          if (assignment?._id) {
            let rolledBack = false;
            let rollbackError = null;
            for (let attempt = 1; attempt <= 3; attempt++) {
              try {
                const delRes = await CalendarAssignment.deleteOne({ _id: assignment._id });
                if (delRes.deletedCount === 1) {
                  rolledBack = true;
                  break;
                }
                const stillExists = await CalendarAssignment.findById(assignment._id);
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
              const errorMsg = rollbackError ? rollbackError.message : 'Delete returned 0 deletedCount and assignment remains in database';
              console.error(
                `[CRITICAL INTEGRITY INCIDENT] Post-write fence compensation failed to purge assignment ${assignment._id} for deleting brand ${brandId}: ${errorMsg}`
              );
              await recordSystemIncident({
                incidentType: 'COMPENSATION_FAILURE',
                severity: 'CRITICAL',
                brandId: String(brandId),
                organizationId: organizationId ? String(organizationId) : null,
                entityType: 'assignment',
                entityId: assignment._id,
                error: errorMsg,
                details: { contentItemId, scheduledDate, brandId: String(brandId) },
              });
              if (userId) {
                await ActivityLog.create({
                  organizationId: organizationId || null,
                  brandId: brandId || null,
                  userId,
                  action: 'INTEGRITY_COMPENSATION_FAILURE',
                  entityType: 'assignment',
                  entityId: assignment._id,
                  details: { error: errorMsg, brandId: String(brandId) },
                }).catch(() => {});
              }
              throw new Error(
                `Write aborted by deletion fence: Brand "${brandId}" entered deleting status, AND compensating rollback failed: ${errorMsg}`
              );
            }
          }
          throw new Error(`Write aborted by deletion fence: Brand "${brandId}" entered deleting status during scheduling.`);
        }
      } catch (fenceErr) {
        if (fenceErr.message.includes('deletion fence') || fenceErr.message.includes('deleting status')) {
          throw fenceErr;
        }
      }
    }

    // Update content item status to assigned
    await ContentItem.findByIdAndUpdate(contentItemId, { status: 'assigned' });

    if (userId) {
      try {
        await ActivityLog.create({
          organizationId: organizationId || null,
          brandId: brandId || null,
          userId,
          action: 'SCHEDULE_CONTENT',
          entityType: 'assignment',
          entityId: assignment._id,
          details: { scheduledDate, publishTime, contentItemId },
        });
      } catch (logErr) {
        console.warn('[ActivityLog Notice]', logErr.message);
      }
    }

    return assignment;
  },

  // Reschedule an existing assignment to a new date
  async rescheduleDeliverable(assignmentId, newDate, newTime, userId) {
    const assignment = await CalendarAssignment.findById(assignmentId);
    if (!assignment) {
      throw new Error('Calendar assignment not found.');
    }

    assignment.scheduledDate = newDate;
    if (newTime) assignment.publishTime = newTime;
    await assignment.save();

    if (userId) {
      try {
        await ActivityLog.create({
          organizationId: assignment.organizationId || null,
          brandId: assignment.brandId || null,
          userId,
          action: 'RESCHEDULE_CONTENT',
          entityType: 'assignment',
          entityId: assignment._id,
          details: { newDate, newTime },
        });
      } catch (logErr) {
        console.warn('[ActivityLog Notice]', logErr.message);
      }
    }

    return assignment;
  },

  // Unassign deliverable from calendar, returning it to inventory
  async unassignDeliverable(assignmentId, userId) {
    const assignment = await CalendarAssignment.findById(assignmentId);
    if (!assignment) {
      throw new Error('Assignment not found.');
    }

    const { calendarPlanId, contentItemId, organizationId, brandId } = assignment;
    await CalendarAssignment.findByIdAndDelete(assignmentId);

    // Re-index remaining sequences
    const remaining = await CalendarAssignment.find({ calendarPlanId }).sort({ sequencePosition: 1 });
    for (let i = 0; i < remaining.length; i++) {
      remaining[i].sequencePosition = i + 1;
      await remaining[i].save();
    }

    // Update content item status back to unassigned
    await ContentItem.findByIdAndUpdate(contentItemId, { status: 'unassigned' });

    if (userId) {
      try {
        await ActivityLog.create({
          organizationId: organizationId || null,
          brandId: brandId || null,
          userId,
          action: 'UNASSIGN_CONTENT',
          entityType: 'assignment',
          entityId: assignment._id,
          details: { contentItemId },
        });
      } catch (logErr) {
        console.warn('[ActivityLog Notice]', logErr.message);
      }
    }

    return { success: true, unassignedContentItemId: contentItemId };
  },

  // Reorder feed sequence without modifying scheduled dates
  async reorderFeedSequence(calendarPlanId, orderedAssignmentIds, userId) {
    for (let index = 0; index < orderedAssignmentIds.length; index++) {
      const id = orderedAssignmentIds[index];
      await CalendarAssignment.findByIdAndUpdate(id, { sequencePosition: index + 1 });
    }

    if (userId && orderedAssignmentIds.length > 0) {
      const sample = await CalendarAssignment.findById(orderedAssignmentIds[0]);
      if (sample) {
        try {
          await ActivityLog.create({
            organizationId: sample.organizationId || null,
            brandId: sample.brandId || null,
            userId,
            action: 'REORDER_FEED',
            entityType: 'assignment',
            details: { calendarPlanId, count: orderedAssignmentIds.length },
          });
        } catch (logErr) {
          console.warn('[ActivityLog Notice]', logErr.message);
        }
      }
    }

    return await CalendarAssignment.find({ calendarPlanId })
      .populate('contentItemId')
      .sort({ sequencePosition: 1 });
  },

  // Get full synchronized plan
  async getPlanAssignments(calendarPlanId) {
    return await CalendarAssignment.find({ calendarPlanId })
      .populate('contentItemId')
      .sort({ sequencePosition: 1 });
  },
};

