import mongoose from 'mongoose'

export const APPLICATION_STATUSES = [
  'New',
  'In review',
  'Interview',
  'Offer',
  'Hired',
  'Rejected',
]

const timelineEntrySchema = new mongoose.Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES, required: true },
    note: { type: String, trim: true, maxlength: 2000 },
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    byName: { type: String, trim: true, maxlength: 160 },
  },
  { _id: true }
)

// Snapshot of the application at submission time; personal data is kept
// minimal and file contents are never stored in the database.
const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    username: { type: String, trim: true, lowercase: true, maxlength: 40 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 24 },
    position: { type: String, required: true, trim: true, maxlength: 120 },
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', index: true },
    note: { type: String, trim: true, maxlength: 2000 },
    resume: { type: String },
    resumeName: { type: String, trim: true, maxlength: 254 },
    additionalFiles: [{ type: String }],
    additionalFileNames: [{ type: String, trim: true, maxlength: 254 }],
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'New',
      index: true,
    },
    timeline: { type: [timelineEntrySchema], default: () => [] },
    consentGivenAt: { type: Date },
  },
  { timestamps: true }
)

applicationSchema.virtual('name').get(function name() {
  return `${this.firstName} ${this.lastName}`.trim()
})

applicationSchema.virtual('jobTitle').get(function jobTitle() {
  return this.position
})

applicationSchema.set('toJSON', {
  virtuals: true,
  transform(doc, ret) {
    ret.id = String(doc._id)
    delete ret.__v
    return ret
  },
})

export const Application = mongoose.model('Application', applicationSchema)
