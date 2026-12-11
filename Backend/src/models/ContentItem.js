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
      enum: ['instagram', 'linkedin', 'facebook', 'youtube'],
      default: 'instagram',
    },
    platforms: {
      type: [String],
      enum: ['linkedin', 'instagram', 'facebook', 'youtube'],
      default: ['instagram'],
    },
    // Phase 4: Google Sheets Synchronization Identity Fields
    source: {
      type: String,
      enum: ['manual', 'google-sheets', 'csv-import'],
      default: 'manual',
      index: true,
    },
    sourceSheetId: {
      type: String,
      default: null,
      trim: true,
    },
    sourceRowId: {
      type: String,
      default: null,
      trim: true,
    },
    lastSyncedFromSheetAt: {
      type: Date,
      default: null,
    },
    isLocallyEdited: {
      type: Boolean,
      default: false,
    },
    locallyEditedFields: [
      {
        type: String,
        trim: true,
      },
    ],
    syncVersion: {
      type: Number,
      default: 1,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

contentItemSchema.index({ organizationId: 1, brandId: 1, status: 1 });
// Non-unique index for filtering by brand/date/title; does not block identical titles
contentItemSchema.index({ brandId: 1, month: 1, year: 1, title: 1 });

// Phase 5 Partial Unique Index:
// Strictly enforces uniqueness ONLY for Google Sheets synchronization records with valid sourceSheetId and sourceRowId.
// Manual posts are completely exempt, allowing multiple manual posts with identical titles!
contentItemSchema.index(
  { brandId: 1, source: 1, sourceSheetId: 1, sourceRowId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      source: 'google-sheets',
      sourceSheetId: { $type: 'string', $gt: '' },
      sourceRowId: { $type: 'string', $gt: '' },
    },
    name: 'brandId_source_sourceSheetId_sourceRowId_partial_unique',
  }
);

export const ContentItem = mongoose.model('ContentItem', contentItemSchema);
