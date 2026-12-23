import mongoose from 'mongoose'

// Hiring stages in the order an applicant moves through them. "Rejected" is a
// closed application, not a stage, so it is kept out of the pipeline.
export const APPLICATION_PIPELINE = [
  'New',
  'In review',
  'Interview',
  'Background checking',
  'Requirements',
  'Offer',
  'Hired',
]

export const APPLICATION_STATUSES = [...APPLICATION_PIPELINE, 'Rejected']

export const APPLICATION_SOURCES = [
  'CDO 2 Cycles website',
  'Facebook or social media',
  'Job board',
  'Friend or family',
  'Employee referral',
  'Walk-in',
  'Other',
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

// Review progress lives beside the application status instead of adding new
// statuses, so the existing timeline, filters and statistics stay unchanged.
const credentialsReviewSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['pending', 'approved'], default: 'pending' },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    byName: { type: String, trim: true, maxlength: 160 },
    at: { type: Date },
    note: { type: String, trim: true, maxlength: 2000 },
  },
  { _id: false }
)

const secondChanceSchema = new mongoose.Schema(
  {
    granted: { type: Boolean, default: false },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    byName: { type: String, trim: true, maxlength: 160 },
    at: { type: Date },
    note: { type: String, trim: true, maxlength: 2000 },
  },
  { _id: false }
)

const hrRemarksSchema = new mongoose.Schema(
  {
    text: { type: String, trim: true, maxlength: 2000 },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    byName: { type: String, trim: true, maxlength: 160 },
    updatedAt: { type: Date },
  },
  { _id: false }
)

const reapplicationSchema = new mongoose.Schema(
  {
    granted: { type: Boolean, default: false },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    byName: { type: String, trim: true, maxlength: 160 },
    at: { type: Date },
    usedAt: { type: Date },
  },
  { _id: false }
)

const examStateSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['locked', 'ready', 'in_progress', 'submitted', 'passed', 'failed'],
      default: 'locked',
    },
    // Pinned at "allow exam" time. New database exams use `exam` + `examVersion`;
    // the string pair stays for applications created before the exam builder.
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam' },
    examVersion: { type: Number, min: 1 },
    setKey: { type: String, trim: true },
    setVersion: { type: String, trim: true },
    attempts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ExamAttempt' }],
    submittedAt: { type: Date },
    secondChance: { type: secondChanceSchema, default: () => ({}) },
  },
  { _id: false }
)

const examStepSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      enum: ['general', 'iq', 'role'],
      required: true,
    },
    status: {
      type: String,
      enum: ['locked', 'ready', 'in_progress', 'submitted', 'passed', 'failed'],
      default: 'locked',
    },
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam' },
    examVersion: { type: Number, min: 1 },
    setKey: { type: String, trim: true },
    setVersion: { type: String, trim: true },
    attempts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ExamAttempt' }],
    submittedAt: { type: Date },
    secondChance: { type: secondChanceSchema, default: () => ({}) },
  },
  { _id: false }
)

const roleExamAccessSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['locked', 'pending_review', 'approved'],
      default: 'locked',
    },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    byName: { type: String, trim: true, maxlength: 160 },
    at: { type: Date },
    note: { type: String, trim: true, maxlength: 2000 },
  },
  { _id: false }
)

examStateSchema.add({
  currentStep: {
    type: String,
    enum: ['general', 'iq', 'role', null],
    default: null,
  },
  steps: { type: [examStepSchema], default: () => [] },
  roleExamAccess: { type: roleExamAccessSchema, default: () => ({ status: 'locked' }) },
})

const reviewSchema = new mongoose.Schema(
  {
    credentials: { type: credentialsReviewSchema, default: () => ({}) },
    exam: { type: examStateSchema, default: () => ({}) },
  },
  { _id: false }
)

// Snapshot of the application at submission time; personal data is kept
// minimal and file bytes live in MongoDB GridFS, referenced here by file id.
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
    source: { type: String, enum: APPLICATION_SOURCES, trim: true },
    // Stored file reference (GridFS id for new uploads, legacy filename for old records).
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
    reapplication: { type: reapplicationSchema, default: undefined },
    timeline: { type: [timelineEntrySchema], default: () => [] },
    review: { type: reviewSchema, default: () => ({}) },
    hrRemarks: { type: hrRemarksSchema, default: undefined, select: false },
    consentGivenAt: { type: Date },
  },
  { timestamps: true }
)

applicationSchema.index({ createdAt: -1, _id: -1 })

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
