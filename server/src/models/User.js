import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

/*
 * An applicant account created from the public application form. HR staff
 * accounts use the same model with role: 'admin'.
 *
 * Applicant data is personal data under the Philippine Data Privacy Act:
 * only collect what the application needs and never expose password hashes.
 */
const userSchema = new mongoose.Schema(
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
    // Never returned by queries unless explicitly selected.
    // bcrypt ignores everything past 72 bytes, so cap the length at 72.
    password: { type: String, required: true, minlength: 8, maxlength: 72, select: false },
    // Bumped on logout to revoke outstanding refresh tokens.
    tokenVersion: { type: Number, default: 0, select: false },
    role: { type: String, enum: ['applicant', 'admin'], default: 'applicant' },
    position: { type: String, trim: true, maxlength: 120 },
    resume: { type: String },
    additionalFiles: [{ type: String }],
    consentGivenAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toJSON = function toJSON() {
  const user = this.toObject();
  delete user.password;
  delete user.tokenVersion;
  return user;
};

export const User = mongoose.model('User', userSchema);
