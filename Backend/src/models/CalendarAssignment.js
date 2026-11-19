import mongoose from 'mongoose';

const calendarAssignmentSchema = new mongoose.Schema(
  {
    agencyId: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
      index: true,
    },
    brandId: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      index: true,
    },
    calendarPlanId: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      index: true,
    },
    contentItemId: {
      type: mongoose.Schema.Types.Mixed,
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
      enum: ['assigned', 'unassigned', 'scheduled', 'ready'],
      default: 'assigned',
    },
  },
  { timestamps: true }
);

calendarAssignmentSchema.index({ calendarPlanId: 1, contentItemId: 1 }, { unique: true });
calendarAssignmentSchema.index({ calendarPlanId: 1, sequencePosition: 1 });

export const CalendarAssignment = mongoose.model('CalendarAssignment', calendarAssignmentSchema);

