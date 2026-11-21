import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

/*
 * HR staff accounts live in their own `admins` collection, separate from
 * applicant accounts. Passwords are hashed and never returned by queries or
 * JSON unless explicitly selected.
 */
const adminSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 40,
      match: /^[a-z0-9._-]+$/,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    phone: { type: String, trim: true, maxlength: 24 },
    department: { type: String, trim: true, maxlength: 120, default: 'HR' },
    password: { type: String, required: true, minlength: 8, maxlength: 72, select: false },
    // Bumped on logout to revoke refresh tokens issued before it.
    tokenVersion: { type: Number, default: 0, select: false },
    // Fixed role so `req.user.role === 'admin'` works with the shared auth guard.
    role: { type: String, enum: ['admin'], default: 'admin', immutable: true },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, collection: 'admins' }
);

adminSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

adminSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

adminSchema.methods.toJSON = function toJSON() {
  const admin = this.toObject();
  delete admin.password;
  delete admin.tokenVersion;
  return admin;
};

export const Admin = mongoose.model('Admin', adminSchema);
