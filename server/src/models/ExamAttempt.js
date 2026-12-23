import mongoose from 'mongoose'

// One submitted or in-progress exam. Correct answers stay in exams.json; only
// the applicant's selections, timing and grade are stored here.
const examAttemptSchema = new mongoose.Schema(
  {
    application: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    step: {
      type: String,
      enum: ['general', 'iq', 'role', 'legacy'],
      default: 'legacy',
      index: true,
    },
    attempt: { type: Number, required: true, min: 1, max: 2 },
    // Published database exam pinned when the attempt starts. The legacy
    // setKey/setVersion pair still resolves old attempts from exams.json.
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', index: true },
    examVersion: { type: Number, min: 1 },
    setKey: { type: String, required: true, trim: true },
    setVersion: { type: String, required: true, trim: true },
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    submittedAt: { type: Date },
    late: { type: Boolean, default: false },
    // One selected option index per question; -1 means unanswered.
    answers: { type: [Number], default: () => [] },
    score: { type: Number, default: 0 },
    total: { type: Number, required: true },
    passed: { type: Boolean, default: false },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
    reviewedAt: { type: Date },
    reviewNote: { type: String, trim: true, maxlength: 2000 },
  },
  { timestamps: true }
)

// Unique per exam step (General/IQ/Role) so each step can have attempt 1-2.
examAttemptSchema.index({ application: 1, step: 1, attempt: 1 }, { unique: true })
examAttemptSchema.index({ submittedAt: -1, startedAt: -1 })

examAttemptSchema.set('toJSON', {
  virtuals: true,
  transform(doc, ret) {
    ret.id = String(doc._id)
    delete ret.__v
    return ret
  },
})

export const ExamAttempt = mongoose.model('ExamAttempt', examAttemptSchema)
