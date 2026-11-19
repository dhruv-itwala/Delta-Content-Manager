import mongoose from 'mongoose';

const calendarPlanSchema = new mongoose.Schema(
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
    title: {
      type: String,
      required: true,
      trim: true,
    },
    month: {
      type: Number, // 0 = Jan, 11 = Dec
      required: true,
      min: 0,
      max: 11,
    },
    year: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['draft', 'active', 'archived'],
      default: 'active',
    },
  },
  { timestamps: true }
);

calendarPlanSchema.index({ brandId: 1, year: 1, month: 1 });

export const CalendarPlan = mongoose.model('CalendarPlan', calendarPlanSchema);

