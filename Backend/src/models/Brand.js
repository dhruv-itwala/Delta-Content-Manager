import mongoose from 'mongoose';
import { encryptString, decryptString, isEncrypted } from '../services/encryptionService.js';

const brandSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
      index: true,
    },
    agencyId: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
      index: true,
    },
    slug: {
      type: String,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    handle: {
      type: String,
      required: true,
      trim: true,
    },
    tagline: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
    },
    avatar: {
      type: String,
      default: '',
    },
    coverImage: {
      type: String,
      default: '',
    },
    themeColor: {
      type: String,
      default: '#6366f1',
    },
    followers: {
      type: String,
      default: '0',
    },
    postsCount: {
      type: Number,
      default: 0,
    },
    followingCount: {
      type: Number,
      default: 0,
    },
    timezone: {
      type: String,
      default: 'UTC',
    },
    googleDriveLink: {
      type: String,
      default: '',
    },
    googleSheetLink: {
      type: String,
      default: '',
    },
    googleApiKey: {
      type: String,
      default: '',
    },
    googleServiceAccountJson: {
      type: String,
      default: '',
    },
    googleServiceAccountEmail: {
      type: String,
      default: '',
    },
    googleWebhookUrl: {
      type: String,
      default: '',
    },
    lastSyncedFromSheetAt: {
      type: Date,
      default: null,
    },
    lastUpdatedSheetAt: {
      type: Date,
      default: null,
    },
    sheetSyncStatus: {
      type: String,
      default: 'idle',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

brandSchema.index({ agencyId: 1, handle: 1 });
brandSchema.index({ organizationId: 1, handle: 1 });

// Nested virtual relationships for hierarchical Brand architecture
brandSchema.virtual('plans', {
  ref: 'CalendarPlan',
  localField: '_id',
  foreignField: 'brandId',
});

brandSchema.virtual('contentItems', {
  ref: 'ContentItem',
  localField: '_id',
  foreignField: 'brandId',
});

brandSchema.virtual('assignments', {
  ref: 'CalendarAssignment',
  localField: '_id',
  foreignField: 'brandId',
});

// Encrypt sensitive Google Cloud credentials and webhook secrets
brandSchema.pre('save', function (next) {
  if (this.googleApiKey && !isEncrypted(this.googleApiKey)) {
    this.googleApiKey = encryptString(this.googleApiKey);
  }
  if (this.googleServiceAccountJson && !isEncrypted(this.googleServiceAccountJson)) {
    this.googleServiceAccountJson = encryptString(this.googleServiceAccountJson);
  }
  if (this.googleWebhookUrl && !isEncrypted(this.googleWebhookUrl)) {
    this.googleWebhookUrl = encryptString(this.googleWebhookUrl);
  }
  next();
});

export const Brand = mongoose.model('Brand', brandSchema);

