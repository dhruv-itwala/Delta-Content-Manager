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
    title: {
      type: String,
      required: true,
      trim: true,
    },
    contentType: {
      type: String,
      enum: ['reel', 'carousel', 'single', 'story'],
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
      enum: ['draft', 'in-review', 'ready', 'scheduled', 'published'],
      default: 'draft',
      index: true,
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

export const ContentItem = mongoose.model('ContentItem', contentItemSchema);

