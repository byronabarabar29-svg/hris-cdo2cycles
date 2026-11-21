import mongoose from 'mongoose';

/** Statuses shown by the HR applications board. */
export const APPLICATION_STATUSES = [
  'New',
  'In review',
  'Interview',
  'Offer',
  'Hired',
  'Rejected',
];

/*
 * A job application. Applicant details are personal data under the Philippine
 * Data Privacy Act, so only the fields needed for recruitment are stored and
 * document paths (not file contents) are kept here.
 */
const timelineEntrySchema = new mongoose.Schema(
  {
    status: { type: String, enum: APPLICATION_STATUSES, required: true },
    note: { type: String, trim: true, maxlength: 2000 },
    at: { type: Date, default: Date.now },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    byName: { type: String, trim: true, maxlength: 160 },
  },
  { _id: true }
);

const applicationSchema = new mongoose.Schema(
  {
    // Set when the applicant signs up at the same time as applying.
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, required: true, trim: true, maxlength: 80 },
    username: { type: String, trim: true, lowercase: true, maxlength: 40 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 24 },
    // Job title copied at submission time so history survives a job being edited.
    position: { type: String, required: true, trim: true, maxlength: 120 },
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', index: true },
    note: { type: String, trim: true, maxlength: 2000 },
    resume: { type: String },
    additionalFiles: [{ type: String }],
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: 'New',
      index: true,
    },
    timeline: { type: [timelineEntrySchema], default: () => [] },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    consentGivenAt: { type: Date },
  },
  { timestamps: true }
);

// The HR table shows a single "name" and "job" column.
applicationSchema.virtual('name').get(function name() {
  return `${this.firstName} ${this.lastName}`.trim();
});

applicationSchema.virtual('jobTitle').get(function jobTitle() {
  return this.position;
});

applicationSchema.set('toJSON', { virtuals: true });

export const Application = mongoose.model('Application', applicationSchema);
