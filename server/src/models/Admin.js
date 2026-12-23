import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { STAFF_ROLES } from '../config/roles.js'

const tokenSchema = new mongoose.Schema(
  {
    tokenHash: { type: String },
    expiresAt: { type: Date },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { _id: false }
)

// HR staff accounts: Sudo > RST Admin > RST Staff. New staff are invited by
// email; the Sudo account is bootstrapped from ADMIN_* environment variables.
const adminSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    middleName: { type: String, trim: true, maxlength: 80, default: '' },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    suffix: { type: String, trim: true, maxlength: 10, default: '' },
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
    password: {
      type: String,
      minlength: 8,
      select: false,
      required() {
        return this.status !== 'invited'
      },
    },
    role: { type: String, enum: STAFF_ROLES, required: true, default: 'rst_staff' },
    status: { type: String, enum: ['invited', 'active', 'disabled'], default: 'active' },
    avatar: { type: String, enum: ['male', 'female'], default: 'male' },
    dateHired: { type: Date },
    invite: { type: tokenSchema, select: false },
    pendingEmail: { type: String, trim: true, lowercase: true, maxlength: 254, select: false },
    emailChange: { type: tokenSchema, select: false },
    passwordReset: { type: tokenSchema, select: false },
    tokenVersion: { type: Number, default: 0 },
    refreshSessions: {
      type: [{
        sessionId: { type: String, required: true },
        tokenHash: { type: String, required: true },
        expiresAt: { type: Date, required: true },
      }],
      default: () => [],
      select: false,
    },
    passwordChangedAt: { type: Date },
    // Notifications newer than this are "unread" for this staff member.
    notificationsReadAt: { type: Date, select: false },
  },
  { timestamps: true }
)

adminSchema.index({ 'invite.tokenHash': 1 }, { sparse: true })
adminSchema.index({ 'emailChange.tokenHash': 1 }, { sparse: true })
adminSchema.index({ 'passwordReset.tokenHash': 1 }, { sparse: true })

adminSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password') || !this.password) return
  this.password = await bcrypt.hash(this.password, 12)
})

adminSchema.methods.comparePassword = function comparePassword(candidate) {
  if (!this.password) return Promise.resolve(false)
  return bcrypt.compare(candidate, this.password)
}

adminSchema.virtual('fullName').get(function fullName() {
  return [this.firstName, this.middleName, this.lastName, this.suffix].filter(Boolean).join(' ')
})

adminSchema.set('toJSON', {
  virtuals: true,
  transform(doc, ret) {
    delete ret.password
    delete ret.invite
    delete ret.emailChange
    delete ret.passwordReset
    delete ret.refreshSessions
    delete ret.pendingEmail
    delete ret.tokenVersion
    delete ret.notificationsReadAt
    delete ret.__v
    ret.id = String(doc._id)
    return ret
  },
})

export const Admin = mongoose.model('Admin', adminSchema)
