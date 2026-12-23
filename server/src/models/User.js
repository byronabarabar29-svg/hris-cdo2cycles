import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { USER_STATUSES } from '../config/roles.js'

// Work history entered by the applicant after applying. Kept on the account
// because it can change independently of a submitted application snapshot.
const experienceSchema = new mongoose.Schema(
  {
    company: { type: String, trim: true, maxlength: 120 },
    role: { type: String, trim: true, maxlength: 120 },
    start: { type: String, trim: true, maxlength: 7 }, // YYYY-MM
    end: { type: String, trim: true, maxlength: 7 },
    details: { type: String, trim: true, maxlength: 2000 },
    reference: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false }
)

// Recruitment details HR may need once an applicant moves forward. Government
// IDs are personal data under the Data Privacy Act: only store what is needed.
const credentialsSchema = new mongoose.Schema(
  {
    birthday: { type: Date },
    address: { type: String, trim: true, maxlength: 300 },
    sss: { type: String, trim: true, maxlength: 40 },
    pagibig: { type: String, trim: true, maxlength: 40 },
    philhealth: { type: String, trim: true, maxlength: 40 },
    experiences: { type: [experienceSchema], default: () => [] },
    skills: { type: [{ type: String, trim: true, maxlength: 80 }], default: () => [] },
    capabilities: { type: [{ type: String, trim: true, maxlength: 80 }], default: () => [] },
    availability: { type: String, trim: true, maxlength: 60 },
    workSetup: { type: String, trim: true, maxlength: 60 },
    expectedSalary: { type: String, trim: true, maxlength: 60 },
    notes: { type: String, trim: true, maxlength: 2000 },
  },
  { _id: false }
)

// Applicant account. Personal data: collect only what recruitment needs.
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
    password: { type: String, required: true, minlength: 8, maxlength: 72, select: false },
    position: { type: String, trim: true, maxlength: 120 },
    consentGivenAt: { type: Date },
    refreshSessions: {
      type: [{
        sessionId: { type: String, required: true },
        tokenHash: { type: String, required: true },
        expiresAt: { type: Date, required: true },
      }],
      default: () => [],
      select: false,
    },
    // `role` is the login type (JWT). `status` is where the person is in the
    // company: applicant -> employee -> former_employee (set by Sudo / RST Admin).
    role: { type: String, enum: ['applicant'], default: 'applicant' },
    status: { type: String, enum: USER_STATUSES, default: 'applicant' },
    tokenVersion: { type: Number, default: 0 },
    dateHired: { type: Date },
    dateSeparated: { type: Date },
    // Stored file reference (GridFS id for new uploads, legacy filename for old records).
    profilePicture: { type: String },
    profilePictureName: { type: String, trim: true, maxlength: 254 },
    credentials: { type: credentialsSchema, default: () => ({}) },
    passwordReset: {
      type: new mongoose.Schema(
        {
          tokenHash: { type: String },
          expiresAt: { type: Date },
        },
        { _id: false }
      ),
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
)

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 12)
})

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password)
}

userSchema.index({ 'passwordReset.tokenHash': 1 }, { sparse: true })
userSchema.index({ createdAt: -1, _id: -1 })

userSchema.set('toJSON', {
  virtuals: true,
  transform(doc, ret) {
    delete ret.password
    delete ret.passwordReset
    delete ret.refreshSessions
    delete ret.__v
    ret.id = String(doc._id)
    return ret
  },
})

export const User = mongoose.model('User', userSchema)
