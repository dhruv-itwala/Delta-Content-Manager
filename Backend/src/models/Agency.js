import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { encryptString, decryptString, isEncrypted } from '../services/encryptionService.js';

const agencySchema = new mongoose.Schema(
  {
    agencyId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    ownerName: {
      type: String,
      required: true,
      trim: true,
    },
    ownerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    secretToken: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'trial'],
      default: 'active',
    },
    tier: {
      type: String,
      enum: ['Starter', 'Agency Pro', 'Enterprise'],
      default: 'Agency Pro',
    },
    brandsLimit: {
      type: Number,
      default: 20,
    },
    teamMembers: [
      {
        id: { type: String, required: true },
        name: { type: String, required: true },
        email: { type: String, required: true },
        role: {
          type: String,
          enum: ['Agency Admin', 'Content Manager', 'Senior Designer', 'Copywriter', 'Client Reviewer'],
          default: 'Content Manager',
        },
        avatar: { type: String, default: '' },
        status: { type: String, enum: ['active', 'invited', 'inactive'], default: 'active' },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    notes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

// Encrypt password & secret tokens using delta-encrypt-decrypt (AES-256-CBC)
agencySchema.pre('save', function (next) {
  if (this.isModified('password') && !isEncrypted(this.password)) {
    this.password = encryptString(this.password);
  }
  if (this.secretToken && !isEncrypted(this.secretToken)) {
    this.secretToken = encryptString(this.secretToken);
  }
  next();
});

// Compare password method (supports delta-encrypt-decrypt AES-256 and bcrypt fallback)
agencySchema.methods.comparePassword = async function (candidatePassword) {
  try {
    if (isEncrypted(this.password)) {
      const decrypted = decryptString(this.password);
      return decrypted === candidatePassword;
    }
    // Bcrypt hash fallback
    if (this.password.startsWith('$2a$') || this.password.startsWith('$2b$')) {
      return await bcrypt.compare(candidatePassword, this.password);
    }
    return this.password === candidatePassword;
  } catch {
    return false;
  }
};

export const Agency = mongoose.model('Agency', agencySchema);
