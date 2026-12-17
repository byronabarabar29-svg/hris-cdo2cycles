import mongoose from "mongoose"

// One immutable exam definition. Drafts may be edited; once published a
// document never changes, so attempts can always load the exact questions the
// applicant saw. Publishing archives the previous published version.
export const EXAM_STATUSES = ["draft", "published", "archived"]
export const EXAM_KINDS = ["general", "iq", "role"]
export const EXAM_TYPES = EXAM_KINDS
export const EXAM_OPTION_COUNT = 4
export const EXAM_MAX_QUESTIONS = 50
export const EXAM_MIN_PASSING_PERCENT = 1
export const EXAM_MAX_PASSING_PERCENT = 100
export const EXAM_MIN_DURATION_MINUTES = 1
export const EXAM_MAX_DURATION_MINUTES = 600

export const normalizeExamRoleKey = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")

export function resolveExamIdentity(input = {}) {
  const rawType = String(input.type || input.kind || "").trim().toLowerCase()
  const type = EXAM_KINDS.includes(rawType) ? rawType : "role"
  if (type === "general") {
    return { type, kind: "general", role: null, roleKey: "__general__", roleLabel: "General" }
  }
  if (type === "iq") {
    return { type, kind: "iq", role: null, roleKey: "__iq__", roleLabel: "IQ" }
  }
  const role = String(input.role ?? input.roleLabel ?? "").trim()
  const roleKey = normalizeExamRoleKey(input.roleKey || role)
  return {
    type: "role",
    kind: "role",
    role: role || null,
    roleKey,
    roleLabel: role || String(input.roleLabel || "").trim() || null,
  }
}

const questionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 80 },
    prompt: { type: String, required: true, trim: true, maxlength: 2000 },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (value) =>
          Array.isArray(value) &&
          value.length === EXAM_OPTION_COUNT &&
          value.every((option) => typeof option === "string" && option.trim() && option.length <= 500),
        message: `Each question needs exactly ${EXAM_OPTION_COUNT} non-empty options.`,
      },
    },
    answer: { type: Number, required: true, min: 0, max: EXAM_OPTION_COUNT - 1 },
  },
  { _id: false }
)

const examSchema = new mongoose.Schema(
  {
    // Canonical exam type.
    type: {
      type: String,
      enum: EXAM_KINDS,
      default: "role",
      index: true,
    },
    // Legacy alias kept for backward compatibility.
    kind: {
      type: String,
      enum: EXAM_KINDS,
      default: "role",
      index: true,
    },
    // Only for role-based exams; null for general/iq.
    role: { type: String, trim: true, maxlength: 120, default: null },
    roleKey: { type: String, required: true, trim: true, maxlength: 120, index: true },
    roleLabel: { type: String, required: true, trim: true, maxlength: 120 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    version: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: EXAM_STATUSES,
      default: "draft",
      index: true,
    },
    // The version HR selected to appear for applicants (one active per exam line).
    isActive: { type: Boolean, default: false, index: true },
    passingPercent: {
      type: Number,
      default: 60,
      min: EXAM_MIN_PASSING_PERCENT,
      max: EXAM_MAX_PASSING_PERCENT,
    },
    durationMinutes: {
      type: Number,
      default: 60,
      min: EXAM_MIN_DURATION_MINUTES,
      max: EXAM_MAX_DURATION_MINUTES,
    },
    questions: { type: [questionSchema], default: () => [] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin" },
    publishedAt: { type: Date },
  },
  { timestamps: true }
)

examSchema.pre("validate", function syncExamIdentity() {
  const identity = resolveExamIdentity(this)
  this.type = identity.type
  this.kind = identity.kind
  this.role = identity.role
  if (identity.roleKey) this.roleKey = identity.roleKey
  if (identity.roleLabel) this.roleLabel = identity.roleLabel

  if (this.type === "role" && !this.role) {
    this.invalidate("role", "Role is required for a role-based exam.")
  }
  if (this.type !== "role") {
    this.role = null
  }
})

examSchema.index({ roleKey: 1, version: 1 }, { unique: true })
examSchema.index({ roleKey: 1, status: 1 })
examSchema.index({ type: 1, status: 1 })

examSchema.set("toJSON", {
  virtuals: true,
  transform(doc, ret) {
    ret.id = String(doc._id)
    ret.type = ret.type || ret.kind || "role"
    ret.kind = ret.kind || ret.type || "role"
    ret.role = ret.type === "role" ? (ret.role || ret.roleLabel || null) : null
    delete ret.__v
    return ret
  },
})

export const Exam = mongoose.model("Exam", examSchema)
