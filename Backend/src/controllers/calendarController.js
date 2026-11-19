import mongoose from 'mongoose';
import { CalendarPlan } from '../models/CalendarPlan.js';
import { CalendarAssignment } from '../models/CalendarAssignment.js';
import { calendarService } from '../services/calendarService.js';

export const getBrandPlans = async (req, res) => {
  try {
    const { brandId } = req.params;
    const { month, year } = req.query;
    let query = { brandId };

    if (month !== undefined && year !== undefined) {
      query.month = Number(month);
      query.year = Number(year);
    }

    const plans = await CalendarPlan.find(query).sort({ year: -1, month: -1 });
    res.status(200).json({ success: true, count: plans.length, data: plans });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve plans.', error: error.message });
  }
};

export const getAssignments = async (req, res) => {
  try {
    const { brandId, calendarPlanId, month, year } = req.query;
    let query = {};
    if (brandId) {
      if (mongoose.isValidObjectId(brandId)) {
        query.brandId = { $in: [brandId, new mongoose.Types.ObjectId(brandId)] };
      } else {
        query.brandId = brandId;
      }
    }
    if (calendarPlanId) query.calendarPlanId = calendarPlanId;
    if (month !== undefined && year !== undefined) {
      const mStr = String(Number(month) + 1).padStart(2, '0');
      const prefix = `${year}-${mStr}`;
      query.scheduledDate = { $regex: `^${prefix}` };
    }
    const assignments = await CalendarAssignment.find(query).sort({ sequencePosition: 1 });
    res.status(200).json({ success: true, count: assignments.length, data: assignments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to retrieve assignments.', error: error.message });
  }
};

export const createPlan = async (req, res) => {
  try {
    const { organizationId, brandId, title, month, year } = req.body;
    const plan = await CalendarPlan.create({
      organizationId,
      brandId,
      title,
      month,
      year,
    });
    res.status(201).json({ success: true, data: plan });
  } catch (error) {
    res.status(500).json({ message: 'Failed to create calendar plan.', error: error.message });
  }
};

export const getPlanAssignments = async (req, res) => {
  try {
    const { calendarId } = req.params;
    const assignments = await calendarService.getPlanAssignments(calendarId);
    res.status(200).json({ success: true, count: assignments.length, data: assignments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch assignments.', error: error.message });
  }
};

export const scheduleAssignment = async (req, res) => {
  try {
    const { calendarPlanId, contentItemId, scheduledDate, publishTime, organizationId, brandId } = req.body;
    const assignment = await calendarService.scheduleDeliverable({
      organizationId,
      brandId,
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
    const { assignmentId } = req.params;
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
    const { assignmentId } = req.params;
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

