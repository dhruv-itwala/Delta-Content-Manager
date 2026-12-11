import mongoose from 'mongoose';
import { verifyPassword } from '../services/passwordService.js';

const adminSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    passwordScheme: {
      type: String,
      default: undefined,
    },
    role: {
      type: String,
      default: 'superadmin',
    },
  },
  { timestamps: true }
);

// Reversible password encryption hooks have been removed in Phase 2 in compliance with NIST SP 800-63B.
// All passwords are one-way hashed and verified via passwordService.

adminSchema.methods.comparePassword = async function (candidatePassword) {
  try {
    return await verifyPassword(candidatePassword, this.password, this.passwordScheme);
  } catch {
    return false;
  }
};

export const Admin = mongoose.model('Admin', adminSchema);
