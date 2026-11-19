import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    type: { type: String, enum: ['image', 'video'], default: 'image' },
    isCover: { type: Boolean, default: false },
    publicId: { type: String },
  },
  { _id: false }
);

const contentItemSchema = new mongoose.Schema(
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
      index: true,
    },
    month: {
      type: Number,
      index: true,
    },
    year: {
      type: Number,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    contentType: {
      type: String,
      enum: ['reel', 'carousel', 'single', 'story', 'image', 'single-image'],
      default: 'single',
    },
    media: [mediaSchema],
    caption: {
      type: String,
      default: '',
    },
    hashtags: [{ type: String, trim: true }],
    status: {
      type: String,
      enum: ['unassigned', 'assigned', 'ready', 'scheduled'],
      default: 'unassigned',
      index: true,
    },
    suggestedDate: {
      type: String,
      trim: true,
    },
    platform: {
      type: String,
      enum: ['instagram'],
      default: 'instagram',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

contentItemSchema.index({ organizationId: 1, brandId: 1, status: 1 });
contentItemSchema.index({ brandId: 1, month: 1, year: 1, title: 1 });

export const ContentItem = mongoose.model('ContentItem', contentItemSchema);

