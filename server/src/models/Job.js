import mongoose from 'mongoose'

export const JOB_TYPES = ['full-time', 'part-time', 'contract', 'internship']
export const JOB_STATUSES = ['open', 'closed']

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    department: { type: String, trim: true, maxlength: 80 },
    location: { type: String, trim: true, maxlength: 120 },
    type: { type: String, enum: JOB_TYPES, default: 'full-time', index: true },
    status: { type: String, enum: JOB_STATUSES, default: 'open', index: true },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
)

jobSchema.set('toJSON', {
  virtuals: true,
  transform(doc, ret) {
    ret.id = String(doc._id)
    delete ret.__v
    return ret
  },
})

export const Job = mongoose.model('Job', jobSchema)
