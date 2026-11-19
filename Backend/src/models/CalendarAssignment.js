import mongoose from 'mongoose';

const calendarAssignmentSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      required: true,
      index: true,
    },
    calendarPlanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CalendarPlan',
      required: true,
      index: true,
    },
    contentItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ContentItem',
      required: true,
      index: true,
    },
    scheduledDate: {
      type: String, // Format: YYYY-MM-DD
      required: true,
      index: true,
    },
    publishTime: {
      type: String, // Format: HH:mm
      default: '12:00',
    },
    sequencePosition: {
      type: Number,
      default: 1,
    },
    status: {
      type: String,
      enum: ['scheduled', 'published', 'failed'],
      default: 'scheduled',
    },
  },
  { timestamps: true }
);

calendarAssignmentSchema.index({ calendarPlanId: 1, contentItemId: 1 }, { unique: true });
calendarAssignmentSchema.index({ calendarPlanId: 1, sequencePosition: 1 });

export const CalendarAssignment = mongoose.model('CalendarAssignment', calendarAssignmentSchema);

