import mongoose from 'mongoose';
import { encryptString, decryptString, isEncrypted } from '../services/encryptionService.js';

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
    role: {
      type: String,
      default: 'superadmin',
    },
  },
  { timestamps: true }
);

// Encrypt password using delta-encrypt-decrypt AES-256-CBC before saving
adminSchema.pre('save', function (next) {
  if (this.isModified('password') && !isEncrypted(this.password)) {
    this.password = encryptString(this.password);
  }
  next();
});

// Compare password method
adminSchema.methods.comparePassword = function (candidatePassword) {
  try {
    if (isEncrypted(this.password)) {
      return decryptString(this.password) === candidatePassword;
    }
    return this.password === candidatePassword;
  } catch {
    return false;
  }
};

export const Admin = mongoose.model('Admin', adminSchema);
