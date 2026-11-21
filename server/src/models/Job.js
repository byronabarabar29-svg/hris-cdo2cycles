import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    department: { type: String, trim: true, maxlength: 120 },
    location: { type: String, trim: true, maxlength: 120 },
    type: {
      type: String,
      enum: ['full-time', 'part-time', 'contract', 'internship'],
      default: 'full-time',
    },
    description: { type: String, required: true, trim: true, maxlength: 10_000 },
    salary: { type: String, trim: true, maxlength: 80 },
    closingDate: { type: Date },
    status: { type: String, enum: ['open', 'closed'], default: 'open', index: true },
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);

export const Job = mongoose.model('Job', jobSchema);
