import mongoose from 'mongoose'

// A referral holds third-party personal data, so keep only what HR needs to
// contact the person and follow up. The referrer is taken from the access
// token, never from the request body.
const referralSchema = new mongoose.Schema(
  {
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    personName: { type: String, required: true, trim: true, maxlength: 80 },
    personEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    personPhone: { type: String, trim: true, maxlength: 24 },
    position: { type: String, trim: true, maxlength: 120 },
    note: { type: String, trim: true, maxlength: 1000 },
    consentGivenAt: { type: Date, required: true },
  },
  { timestamps: true }
)

referralSchema.index({ referredBy: 1, personEmail: 1 })

referralSchema.set('toJSON', {
  transform(doc, ret) {
    ret.id = String(doc._id)
    delete ret.__v
    return ret
  },
})

export const Referral = mongoose.model('Referral', referralSchema)
