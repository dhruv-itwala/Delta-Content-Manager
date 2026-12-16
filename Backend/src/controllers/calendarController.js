import mongoose from 'mongoose';
import { CalendarPlan } from '../models/CalendarPlan.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { Brand } from '../models/Brand.js';
import { recordSystemIncident } from '../models/SystemIncident.js';
import { calendarService } from '../services/calendarService.js';
import { getAccessibleBrandIds } from '../middleware/tenantIsolation.js';

export const getBrandPlans = async (req, res) => {
  try {
    const brandId = req.brandId || req.params.brandId;
    const { month, year } = req.query;
    let query = { brandId };

    if (month !== undefined && year !== undefined) {
      query.month = Number(month);
      query.year = Number(year);
    }

    const plans = await CalendarPlan.find(query).sort({ year: -1, month: -1 }).lean();
    res.status(200).json({ success: true, count: plans.length, data: plans });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve plans.', error: error.message });
  }
};

export const getAssignments = async (req, res) => {
  try {
    const accessibleBrandIds = await getAccessibleBrandIds(req.user, req);
    if (!accessibleBrandIds || accessibleBrandIds.length === 0) {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }

    const { brandId, calendarPlanId, month, year } = req.query;
    let query = {};

    if (brandId) {
      const accessibleSet = new Set(accessibleBrandIds.map(String));
      if (!accessibleSet.has(String(brandId))) {
        return res.status(200).json({ success: true, count: 0, data: [] });
      }
      query.brandId = brandId;
    } else {
      query.brandId = { $in: accessibleBrandIds };
    }

    if (calendarPlanId) query.calendarPlanId = calendarPlanId;
    if (month !== undefined && year !== undefined) {
      const mStr = String(Number(month) + 1).padStart(2, '0');
      const prefix = `${year}-${mStr}`;
      query.scheduledDate = { $regex: `^${prefix}` };
    }

    const assignments = await CalendarAssignment.find(query).sort({ sequencePosition: 1 }).lean();
    res.status(200).json({ success: true, count: assignments.length, data: assignments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve assignments.', error: error.message });
  }
};

export const createPlan = async (req, res) => {
  try {
    const targetBrandId = req.brandId || req.body.brandId;
    const { title, month, year, organizationId } = req.body;
    const agencyRef = req.user?.agencyId || req.agency?._id;

    // 1. Atomic Pre-write check: Reject writes if Brand is deleting or inactive
    if (targetBrandId && mongoose.connection.readyState === 1) {
      const targetBrand = await Brand.findById(targetBrandId).select('isActive isDeleting').lean();
      if (!targetBrand || !targetBrand.isActive || targetBrand.isDeleting) {
        return res.status(403).json({ message: 'Cannot create calendar plan: Brand is inactive or in deleting status.' });
      }
    }

    const plan = await CalendarPlan.create({
      organizationId: organizationId || agencyRef,
      agencyId: agencyRef,
      brandId: targetBrandId,
      title,
      month: Number(month),
      year: Number(year),
      status: 'active',
    });

    // 2. Atomic Post-write fence: verify Brand did not enter deleting status during creation
    if (targetBrandId && mongoose.connection.readyState === 1) {
      const postCheck = await Brand.findById(targetBrandId).select('isActive isDeleting');
      if (!postCheck || !postCheck.isActive || postCheck.isDeleting) {
        let rolledBack = false;
        let rollbackError = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const delRes = await CalendarPlan.deleteOne({ _id: plan._id });
            if (delRes.deletedCount === 1) {
              rolledBack = true;
              break;
            }
            const stillExists = await CalendarPlan.findById(plan._id);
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
          const errorMsg = rollbackError ? rollbackError.message : 'Delete returned 0 deletedCount and plan remains';
          await recordSystemIncident({
            incidentType: 'COMPENSATION_FAILURE',
            severity: 'CRITICAL',
            brandId: String(targetBrandId),
            organizationId: organizationId ? String(organizationId) : null,
            entityType: 'plan',
            entityId: plan._id,
            error: errorMsg,
            details: { title, month, year, brandId: String(targetBrandId) },
          });
          return res.status(500).json({
            message: `Brand entered deleting status, and compensating rollback failed: ${errorMsg}`,
          });
        }

        return res.status(403).json({ message: 'Write aborted: Brand entered deleting status during creation.' });
      }
    }

    res.status(201).json({ success: true, data: plan });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create calendar plan.', error: error.message });
  }
};

export const getPlanAssignments = async (req, res) => {
  try {
    const planId = req.calendarPlan ? req.calendarPlan._id : req.params.calendarId;
    const assignments = await calendarService.getPlanAssignments(planId);
    res.status(200).json({ success: true, count: assignments.length, data: assignments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch assignments.', error: error.message });
  }
};

export const scheduleAssignment = async (req, res) => {
  try {
    const { calendarPlanId, contentItemId, scheduledDate, publishTime, organizationId, brandId } = req.body;
    const verifiedBrandId = req.verifiedPlan ? req.verifiedPlan.brandId : brandId;
    const agencyRef = req.user?.agencyId || req.agency?._id;

    const assignment = await calendarService.scheduleDeliverable({
      organizationId: organizationId || agencyRef,
      agencyId: agencyRef,
      brandId: verifiedBrandId,
      calendarPlanId,
      contentItemId,
      scheduledDate,
      publishTime,
      userId: req.user._id,
    });
    res.status(201).json({ success: true, data: assignment });
  } catch (error) {
    res.status(500).json({ message: 'Failed to schedule deliverable.', error: error.message });
  }
};

export const rescheduleAssignment = async (req, res) => {
  try {
    const assignmentId = req.assignment ? req.assignment._id : req.params.assignmentId;
    const { scheduledDate, publishTime } = req.body;
    const assignment = await calendarService.rescheduleDeliverable(
      assignmentId,
      scheduledDate,
      publishTime,
      req.user._id
    );
    res.status(200).json({ success: true, data: assignment });
  } catch (error) {
    res.status(500).json({ message: 'Failed to reschedule deliverable.', error: error.message });
  }
};

export const unassignAssignment = async (req, res) => {
  try {
    const assignmentId = req.assignment ? req.assignment._id : req.params.assignmentId;
    const result = await calendarService.unassignDeliverable(assignmentId, req.user._id);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ message: 'Failed to unassign deliverable.', error: error.message });
  }
};

export const batchReorderFeed = async (req, res) => {
  try {
    const { calendarPlanId, assignmentIds } = req.body;
    const updated = await calendarService.reorderFeedSequence(calendarPlanId, assignmentIds, req.user._id);
    res.status(200).json({ success: true, count: updated.length, data: updated });
  } catch (error) {
    res.status(500).json({ message: 'Failed to reorder feed assignments.', error: error.message });
  }
};
