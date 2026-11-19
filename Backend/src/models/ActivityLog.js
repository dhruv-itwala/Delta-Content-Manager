import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
      index: true,
    },
    brandId: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
    },
    action: {
      type: String,
      required: true,
    },
    entityType: {
      type: String,
      default: 'content',
    },
    entityId: {
      type: mongoose.Schema.Types.Mixed,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
