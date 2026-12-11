import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    familyId: {
      type: String,
      required: true,
      index: true,
    },
    principalType: {
      type: String,
      required: true,
      enum: ['user', 'superadmin'],
      index: true,
    },
    principalId: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      index: true,
    },
    agencyId: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
      index: true,
    },
    refreshTokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    previousRefreshTokenHash: {
      type: String,
      default: null,
      index: true,
    },
    generation: {
      type: Number,
      default: 0,
    },
    jwtSecretFingerprint: {
      type: String,
      default: null,
      index: true,
    },
    isRevoked: {
      type: Boolean,
      default: false,
      index: true,
    },
    revokedReason: {
      type: String,
      default: '',
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
    userAgent: {
      type: String,
      default: '',
    },
    ipAddress: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

// Absolute TTL index for database-level cleanup
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ principalType: 1, principalId: 1, isRevoked: 1 });
sessionSchema.index({ agencyId: 1, isRevoked: 1 });

export const Session = mongoose.model('Session', sessionSchema);

