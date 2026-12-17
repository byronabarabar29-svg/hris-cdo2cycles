import mongoose from 'mongoose'
import { Application } from '../models/Application.js'
import { Exam } from '../models/Exam.js'
import { ExamAttempt } from '../models/ExamAttempt.js'
import { Job } from '../models/Job.js'
import { ApiError } from '../middleware/error.js'
import {
  EXAM_MAX_DURATION_MINUTES,
  EXAM_MAX_PASSING_PERCENT,
  EXAM_MIN_DURATION_MINUTES,
  EXAM_MIN_PASSING_PERCENT,
  EXAM_MAX_QUESTIONS,
  resolveExamIdentity,
} from '../models/Exam.js'
import { examSettings } from '../config/exams.js'
import { isManager } from '../config/roles.js'
import { normalizeKey } from '../services/examSets.js'
import { aiStatus, generateQuestions } from '../services/examGenerator.js'
import { normalizeQuestions, publishProblem } from '../utils/examQuestions.js'
import { cleanString } from '../utils/input.js'

/** Load an exam by route id; malformed ids are a 404, not a database error. */
async function findExam(param) {
  if (!mongoose.isValidObjectId(param)) throw new ApiError(404, 'Exam not found.')
  const exam = await Exam.findById(param)
  if (!exam) throw new ApiError(404, 'Exam not found.')
  return exam
}

const summaryOf = (exam) => ({
  id: String(exam._id),
  type: exam.type || exam.kind || 'role',
  kind: exam.kind || exam.type || 'role',
  role: (exam.type || exam.kind) === 'role' ? (exam.role || exam.roleLabel || null) : null,
  roleKey: exam.roleKey,
  roleLabel: exam.roleLabel,
  title: exam.title,
  version: exam.version,
  status: exam.status,
  isActive: Boolean(exam.isActive),
  questionCount: exam.questions?.length || 0,
  passingPercent: exam.passingPercent,
  durationMinutes: exam.durationMinutes,
  publishedAt: exam.publishedAt || null,
  createdAt: exam.createdAt || null,
  updatedAt: exam.updatedAt || null,
})

const sameExamLine = (exam) => {
  const type = exam.type || exam.kind || 'role'
  if (type === 'role') return { roleKey: exam.roleKey }
  return { $or: [{ type }, { kind: type }, { roleKey: type === 'general' ? '__general__' : '__iq__' }] }
}

/** Roles to choose from: current job titles plus roles that already have exams. */
export async function listExamRoles(req, res) {
  const [jobs, exams] = await Promise.all([
    Job.find().select('title department status').sort({ title: 1 }).lean(),
    Exam.find()
      .select('roleKey roleLabel title status version publishedAt updatedAt')
      .sort({ updatedAt: -1 })
      .lean(),
  ])

  const roles = new Map()

  for (const job of jobs) {
    const roleKey = normalizeKey(job.title)
    if (!roleKey) continue
    if (!roles.has(roleKey)) {
      roles.set(roleKey, {
        roleKey,
        roleLabel: job.title,
        department: job.department || '',
        jobStatus: job.status || '',
        draftId: null,
        draftUpdatedAt: null,
        publishedId: null,
        publishedVersion: null,
        publishedAt: null,
        hasPublished: false,
      })
    }
  }

  for (const exam of exams) {
    if (!roles.has(exam.roleKey)) {
      roles.set(exam.roleKey, {
        roleKey: exam.roleKey,
        roleLabel: exam.roleLabel,
        department: '',
        jobStatus: '',
        draftId: null,
        draftUpdatedAt: null,
        publishedId: null,
        publishedVersion: null,
        publishedAt: null,
        hasPublished: false,
        activeExamId: null,
        activeVersion: null,
      })
    }
    const role = roles.get(exam.roleKey)
    if (role.activeExamId === undefined) { role.activeExamId = null; role.activeVersion = null }
    if (exam.status === 'draft') {
      role.draftId = String(exam._id)
      role.draftUpdatedAt = exam.updatedAt || null
    } else if (exam.status === 'published') {
      role.hasPublished = true
      // Prefer the HR-selected active version; fall back to latest published for legacy records.
      if (exam.isActive || !role.publishedId) {
        role.publishedId = String(exam._id)
        role.publishedVersion = exam.version
        role.publishedAt = exam.publishedAt || null
      }
      if (exam.isActive) {
        role.activeExamId = String(exam._id)
        role.activeVersion = exam.version
      }
    }
  }

  res.json({
    ai: aiStatus(),
    roles: [...roles.values()].sort((a, b) => a.roleLabel.localeCompare(b.roleLabel)),
  })
}

/** All exam definitions, newest version per role first. */
export async function listExams(req, res) {
  const [exams, attemptRefs, pinnedRefs] = await Promise.all([
    Exam.find().lean(),
    ExamAttempt.distinct('exam'),
    Application.distinct('review.exam.exam'),
  ])

  const draftByRole = new Map()
  for (const exam of exams) {
    if (exam.status === 'draft' && !draftByRole.has(exam.roleKey)) {
      draftByRole.set(exam.roleKey, String(exam._id))
    }
  }
  const usedIds = new Set(
    [...attemptRefs, ...pinnedRefs].filter(Boolean).map((id) => String(id))
  )

  const kindOrder = { general: 0, iq: 1, role: 2 }
  const items = exams
    .map((exam) => ({
      ...summaryOf(exam),
      roleDraftId: draftByRole.get(exam.roleKey) || null,
      inUse: usedIds.has(String(exam._id)),
    }))
    .sort((a, b) =>
      (kindOrder[a.kind] ?? 2) - (kindOrder[b.kind] ?? 2)
      || String(a.roleLabel || '').localeCompare(String(b.roleLabel || ''))
      || b.version - a.version
    )

  res.json({
    ai: aiStatus(),
    settings: examSettings(),
    counts: {
      total: items.length,
      drafts: items.filter((item) => item.status === 'draft').length,
      published: items.filter((item) => item.status === 'published').length,
      archived: items.filter((item) => item.status === 'archived').length,
    },
    items,
  })
}

export async function getExam(req, res) {
  const exam = await findExam(req.params.id)
  res.json({ exam: exam.toJSON(), ai: aiStatus() })
}

export async function createExam(req, res) {
  const requestedType = cleanString(req.body?.type ?? req.body?.kind, 20).toLowerCase() || 'role'
  if (!['general', 'iq', 'role'].includes(requestedType)) {
    throw new ApiError(400, 'Exam type must be General, IQ, or Role-based.')
  }

  const identity = resolveExamIdentity({
    type: requestedType,
    role: req.body?.role,
    roleLabel: req.body?.roleLabel,
  })
  if (identity.type === 'role' && !identity.role) {
    throw new ApiError(400, 'Choose a role for the role-based exam.')
  }
  if (identity.type === 'role' && !identity.roleKey) {
    throw new ApiError(400, 'Choose a valid role for the role-based exam.')
  }

  const existingDraft = await Exam.findOne({ ...sameExamLine(identity), status: 'draft' })
  if (existingDraft) {
    throw new ApiError(409, `A draft already exists for ${identity.roleLabel}. Open it instead of creating another.`)
  }

  const latest = await Exam.findOne(sameExamLine(identity)).sort({ version: -1 }).select('version').lean()
  const settings = examSettings()
  const exam = await Exam.create({
    type: identity.type,
    kind: identity.kind,
    role: identity.role,
    roleKey: identity.roleKey,
    roleLabel: identity.roleLabel,
    title: cleanString(req.body?.title, 160) || `${identity.roleLabel} exam`,
    version: (latest?.version || 0) + 1,
    status: 'draft',
    passingPercent: settings.passingPercent,
    durationMinutes: settings.durationMinutes,
    questions: [],
    createdBy: req.auth.id,
  })

  res.status(201).json(exam.toJSON())
}

export async function updateExam(req, res) {
  const exam = await findExam(req.params.id)
  if (exam.status !== 'draft') {
    throw new ApiError(400, 'Published exams cannot be edited. Create a new draft for this role.')
  }

  if (req.body?.title !== undefined) {
    const title = cleanString(req.body.title, 160)
    if (!title) throw new ApiError(400, 'Give the exam a title.')
    exam.title = title
  }

  if (req.body?.passingPercent !== undefined) {
    const value = Number(req.body.passingPercent)
    if (
      !Number.isInteger(value) ||
      value < EXAM_MIN_PASSING_PERCENT ||
      value > EXAM_MAX_PASSING_PERCENT
    ) {
      throw new ApiError(400, 'Passing percent must be a whole number from 1 to 100.')
    }
    exam.passingPercent = value
  }

  if (req.body?.durationMinutes !== undefined) {
    const value = Number(req.body.durationMinutes)
    if (
      !Number.isInteger(value) ||
      value < EXAM_MIN_DURATION_MINUTES ||
      value > EXAM_MAX_DURATION_MINUTES
    ) {
      throw new ApiError(400, 'Time limit must be a whole number of minutes from 1 to 600.')
    }
    exam.durationMinutes = value
  }

  if (req.body?.questions !== undefined) {
    exam.questions = normalizeQuestions(req.body.questions)
  }

  await exam.save()
  res.json(exam.toJSON())
}

export async function publishExam(req, res) {
  const exam = await findExam(req.params.id)
  if (exam.status !== 'draft') throw new ApiError(400, 'Only a draft can be published.')

  const problem = publishProblem(exam.questions)
  if (problem) throw new ApiError(400, problem)

  exam.status = 'published'
  exam.publishedBy = req.auth.id
  exam.publishedAt = new Date()
  exam.isActive = false
  await exam.save()

  const hasActive = await Exam.exists({ ...sameExamLine(exam), status: 'published', isActive: true })

  res.json({
    exam: summaryOf(exam),
    message: hasActive
      ? `Published ${exam.title} v${exam.version}. Select it as the active version if you want applicants to use it.`
      : `Published ${exam.title} v${exam.version}. Select it as the active version so applicants can use it.`,
  })
}

/** HR chooses which published version applicants will take for this exam line. */
export async function activateExam(req, res) {
  const exam = await findExam(req.params.id)
  if (exam.status !== 'published') {
    throw new ApiError(400, 'Only a published exam version can be selected for applicants.')
  }

  await Exam.updateMany({ ...sameExamLine(exam), isActive: true }, { $set: { isActive: false } })
  exam.isActive = true
  await exam.save()

  res.json({
    exam: summaryOf(exam),
    message: `${exam.title} v${exam.version} is now the active version for applicants.`,
  })
}

export async function deleteExam(req, res) {
  const exam = await findExam(req.params.id)

  if (exam.status !== 'draft' && !isManager(req.auth?.role)) {
    throw new ApiError(403, 'Only RST Admin or Sudo can delete a published or archived exam.')
  }

  // Attempts and applications pin an exam for history. Deleting it would break
  // their review, so those versions can only be removed once nothing points at them.
  const [attemptRef, applicationRef] = await Promise.all([
    ExamAttempt.exists({ exam: exam._id }),
    Application.exists({ 'review.exam.exam': exam._id }),
  ])
  if (attemptRef || applicationRef) {
    throw new ApiError(
      409,
      'This exam is linked to applicant records. Keep it so past attempts and exam access stay reviewable.'
    )
  }

  await exam.deleteOne()
  res.status(204).end()
}

/** Start a new draft version from a published or archived exam. */
export async function createExamVersion(req, res) {
  const source = await findExam(req.params.id)
  if (source.status === 'draft') {
    throw new ApiError(400, 'This is already a draft. Open it to edit the questions.')
  }

  const existingDraft = await Exam.findOne({ roleKey: source.roleKey, status: 'draft' })
  if (existingDraft) {
    throw new ApiError(409, 'A draft already exists for this role. Open it instead of creating another.')
  }

  const latest = await Exam.findOne({ roleKey: source.roleKey })
    .sort({ version: -1 })
    .select('version')
    .lean()

  const identity = resolveExamIdentity(source)
  const exam = await Exam.create({
    type: identity.type,
    kind: identity.kind,
    role: identity.role,
    roleKey: source.roleKey,
    roleLabel: source.roleLabel,
    title: source.title,
    version: (latest?.version || source.version) + 1,
    status: 'draft',
    passingPercent: source.passingPercent,
    durationMinutes: source.durationMinutes,
    questions: source.questions.map((question) => ({
      id: question.id,
      prompt: question.prompt,
      options: [...question.options],
      answer: question.answer,
    })),
    createdBy: req.auth.id,
  })

  res.status(201).json(exam.toJSON())
}

/** Generate draft questions with the configured AI provider. */
export async function generateExamQuestions(req, res) {
  if (!aiStatus().configured) {
    throw new ApiError(
      503,
      'AI generation is not configured. Add AI_API_KEY to the server environment to enable it.'
    )
  }

  const exam = await findExam(req.params.id)
  if (exam.status !== 'draft') throw new ApiError(400, 'Only a draft can be generated.')

  const questions = await generateQuestions({
    roleLabel: exam.roleLabel,
    count: req.body?.count ?? EXAM_MAX_QUESTIONS,
    difficulty: req.body?.difficulty,
    focus: req.body?.focus,
  })

  exam.questions = questions
  await exam.save()

  res.json({
    exam: exam.toJSON(),
    message: `Generated ${questions.length} draft questions. Review them before publishing.`,
  })
}
