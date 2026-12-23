import { Application } from '../models/Application.js'
import { ExamAttempt } from '../models/ExamAttempt.js'
import { Exam } from '../models/Exam.js'
import { User } from '../models/User.js'
import { Admin } from '../models/Admin.js'
import { ApiError } from '../middleware/error.js'
import { cleanString, pagination } from '../utils/input.js'
import {
  examSettings,
  grade,
  publicQuestions,
  answerKey,
} from '../config/exams.js'
import {
  resolveExamPipelineForApplication,
  setForApplication,
  setForAttempt,
} from '../services/examSets.js'
import {
  clientPage,
  sendCredentialsApprovedEmail,
  sendExamReadyEmail,
  sendRetakeGrantedEmail,
} from '../utils/mailer.js'

const MAX_ATTEMPTS = 2

const actorName = async (req) => {
  const admin = await Admin.findById(req.auth.id).select('firstName lastName')
  return admin ? `${admin.firstName} ${admin.lastName}`.trim() : 'HR team'
}

const findApplication = async (id) => {
  const application = await Application.findById(id)
  if (!application) throw new ApiError(404, 'Application not found.')
  return application
}

const ensureApplicantOwner = (req, application) => {
  if (String(application.user || '') !== String(req.auth?.id)) {
    throw new ApiError(403, 'You can only open exams for your own application.')
  }
}

const examUrlFor = (application) => clientPage(`/user/${application.user}/exams`)

const STEP_LABELS = { general: 'General', iq: 'IQ', role: 'Role-based' }
const STEP_KEYS = ['general', 'iq', 'role']

const legacyPipeline = (application) => {
  const exam = application.review?.exam || {}
  return [{
    key: 'role',
    label: 'Role-based',
    status: exam.status || 'locked',
    exam: exam.exam,
    examVersion: exam.examVersion,
    setKey: exam.setKey,
    setVersion: exam.setVersion,
    attempts: exam.attempts || [],
    submittedAt: exam.submittedAt,
    secondChance: exam.secondChance || {},
  }]
}

const pipelineSteps = (application) => {
  const exam = application.review?.exam || {}
  if (Array.isArray(exam.steps) && exam.steps.length) {
    return exam.steps.map((step) => ({
      key: step.key,
      label: STEP_LABELS[step.key] || 'Exam',
      status: step.status || 'locked',
      exam: step.exam,
      examVersion: step.examVersion,
      setKey: step.setKey,
      setVersion: step.setVersion,
      attempts: step.attempts || [],
      submittedAt: step.submittedAt,
      secondChance: step.secondChance || {},
    }))
  }
  return legacyPipeline(application)
}

const ensureApplicationOpen = (application) => {
  if (['Rejected', 'Hired'].includes(application.status)) {
    throw new ApiError(403, 'This application is closed, so the exam is no longer available.')
  }
}

const hasSubmittedAttempt = (step) =>
  ['passed', 'failed', 'submitted'].includes(step?.status) || Boolean(step?.submittedAt)

const isActionableStep = (status) => ['ready', 'in_progress'].includes(status)

// Keep in-flight records aligned with the current flow: General is always followed by IQ,
// and IQ is followed by HR review/approval for the Role-based exam (HR has final say).
const summarizeAttempts = (list = []) => {
  const attempts = [...list].sort((a, b) => (a.attempt || 0) - (b.attempt || 0))
  const latest = attempts[attempts.length - 1] || null
  const submitted = attempts.filter((a) => a.submittedAt)
  const latestSubmitted = submitted[submitted.length - 1] || null
  const active = [...attempts].reverse().find((a) => !a.submittedAt) || null
  const passed = submitted.some((a) => a.passed)
  const failed = !passed && submitted.length > 0
  return { attempts, latest, latestSubmitted, active, passed, failed, submitted }
}

// Migrate legacy single-step exam state into the 3-step pipeline (General -> IQ -> HR approval -> Role).
// Preserves existing attempt records/scores; does not guess pass/fail for missing steps.
async function migrateLegacyExamToPipeline(application) {
  const review = application.review || (application.review = {})
  const exam = review.exam
  if (!exam) return false
  if (Array.isArray(exam.steps) && exam.steps.length) return false

  const attempts = await ExamAttempt.find({ application: application._id })
    .select('step attempt submittedAt passed late exam examVersion setKey setVersion')
    .sort({ step: 1, attempt: 1 })
    .lean()

  const hasLegacyState = Boolean((exam.status && exam.status !== 'locked') || (exam.attempts?.length) || exam.setKey || exam.exam || exam.submittedAt)
  if (!hasLegacyState && attempts.length === 0) return false

  const grouped = { general: [], iq: [], role: [] }
  const examKindCache = new Map()
  for (const attempt of attempts) {
    let key = attempt.step === 'legacy' ? 'role' : attempt.step
    // Infer actual step from linked exam type/kind (handles legacy records labeled role/legacy).
    if (attempt.exam) {
      const examId = String(attempt.exam)
      if (!examKindCache.has(examId)) {
        const linked = await Exam.findById(attempt.exam).select('type kind roleKey').lean().catch(() => null)
        const inferred = linked?.type || linked?.kind || (linked?.roleKey === '__general__' ? 'general' : linked?.roleKey === '__iq__' ? 'iq' : null)
        examKindCache.set(examId, inferred)
      }
      const kind = examKindCache.get(examId)
      if (kind && STEP_KEYS.includes(kind)) key = kind
    }
    // Fallback for legacy records with no/unknown linked exam.
    if (!STEP_KEYS.includes(key) || key === 'role') {
      const sk = String(attempt.setKey || '').toLowerCase()
      if (sk === '__general__' || sk === 'general') key = 'general'
      else if (sk === '__iq__' || sk === 'iq') key = 'iq'
      else if (sk) key = 'role'
      else if (!STEP_KEYS.includes(key)) key = 'role'
    }

    // Persist corrected step label so per-step attempt queries/counts work going forward.
    if (attempt.step !== key) {
      try {
        await ExamAttempt.updateOne({ _id: attempt._id }, { $set: { step: key } })
        attempt.step = key
      } catch {
        // ignore conflicts; state migration below still uses inferred key
      }
    }

    if (!grouped[key]) grouped[key] = []
    grouped[key].push(attempt)
  }

  const hasGeneral = grouped.general.length > 0
  const hasIq = grouped.iq.length > 0
  const hasRole = grouped.role.length > 0

  let resolved = { general: null, iq: null, role: null }
  try { resolved = await resolveExamPipelineForApplication(application) } catch { /* keep nulls */ }

  const roleSummary = summarizeAttempts(grouped.role)
  const generalSummary = summarizeAttempts(grouped.general)
  const iqSummary = summarizeAttempts(grouped.iq)

  // Legacy single-exam apps had only role/legacy attempts. Keep that history on role,
  // but force the new sequence for future progress: General -> IQ -> HR approval -> Role.
  const legacyRoleOnly = !hasGeneral && !hasIq && (hasRole || hasLegacyState)

  const buildStep = (key) => {
    const summary = key === 'general' ? generalSummary : key === 'iq' ? iqSummary : roleSummary
    const published = resolved[key] || null
    const latest = summary.latest || null
    const legacyRoleMeta = key === 'role' ? exam : null
    const hasSubmitted = Boolean(summary.latestSubmitted)
    const hasActive = Boolean(summary.active)
    let status = 'locked'
    if (hasActive) status = 'in_progress'
    else if (summary.passed) status = 'passed'
    else if (summary.failed) status = 'failed'
    else if (hasSubmitted) status = 'submitted'

    if (legacyRoleOnly && key === 'role') {
      if (hasActive) status = 'in_progress'
      else if (exam.status === 'passed' || summary.passed) status = 'passed'
      else if (exam.status === 'failed' || summary.failed) status = 'failed'
      else if (exam.status === 'submitted' || hasSubmitted) status = 'submitted'
      else status = 'locked'
    }

    return {
      key,
      status,
      exam: latest?.exam || legacyRoleMeta?.exam || published?._id,
      examVersion: latest?.examVersion || legacyRoleMeta?.examVersion || published?.version,
      setKey: latest?.setKey || legacyRoleMeta?.setKey || published?.roleKey,
      setVersion: latest?.setVersion || legacyRoleMeta?.setVersion || (published ? String(published.version) : undefined),
      attempts: summary.attempts.map((a) => a.attempt).filter((n) => Number.isInteger(n)),
      submittedAt: summary.latestSubmitted?.submittedAt || (key === 'role' ? legacyRoleMeta?.submittedAt : undefined),
      secondChance: key === 'role' ? (legacyRoleMeta?.secondChance || {}) : {},
    }
  }

  exam.steps = STEP_KEYS.map(buildStep)
  exam.roleExamAccess = exam.roleExamAccess || { status: 'locked' }

  const general = exam.steps.find((s) => s.key === 'general')
  const iq = exam.steps.find((s) => s.key === 'iq')
  const role = exam.steps.find((s) => s.key === 'role')

  const stage1Granted = Boolean(
    exam.status && exam.status !== 'locked'
      ? (general?.status !== 'locked' || iq?.status !== 'locked' || hasSubmittedAttempt(general) || hasSubmittedAttempt(iq) || (general?.attempts?.length || 0) > 0 || (iq?.attempts?.length || 0) > 0)
      : false
  )

  // Stage 1: General + IQ are unlocked together (either order). Do not block IQ on General.
  if (general && general.status === 'locked' && !(general.attempts?.length) && stage1Granted) general.status = 'ready'
  if (iq && iq.status === 'locked' && !(iq.attempts?.length) && stage1Granted) iq.status = 'ready'

  // Legacy role-only case: keep old role history but move the applicant into the new sequence.
  if (legacyRoleOnly && role && !hasSubmittedAttempt(general) && !hasSubmittedAttempt(iq)) {
    if (general && !(general.attempts?.length) && !hasSubmittedAttempt(general)) general.status = 'ready'
    if (iq && !(iq.attempts?.length) && !hasSubmittedAttempt(iq)) iq.status = 'ready'
    exam.roleExamAccess.status = exam.roleExamAccess.status === 'approved' ? 'approved' : 'locked'
  }

  // Stage 2: Role unlocks only after HR approval, and only after both General and IQ are submitted.
  if (general && iq && role && hasSubmittedAttempt(general) && hasSubmittedAttempt(iq) && role.status === 'locked' && !(role.attempts?.length)) {
    exam.roleExamAccess.status = exam.roleExamAccess.status === 'approved' ? 'approved' : 'pending_review'
    if (exam.roleExamAccess.status === 'approved') role.status = 'ready'
  }

  if (!isActionableStep(general?.status) && !isActionableStep(iq?.status) && !isActionableStep(role?.status)) {
    if (general && !hasSubmittedAttempt(general) && !hasSubmittedAttempt(iq) && stage1Granted) {
      general.status = 'ready'
      if (iq && !(iq.attempts?.length)) iq.status = 'ready'
    }
  }

  const actionable = ['general', 'iq', 'role']
    .map((k) => exam.steps.find((s) => s.key === k))
    .find((s) => s && isActionableStep(s.status))
  exam.currentStep = actionable?.key || (exam.roleExamAccess?.status === 'pending_review' ? 'role' : (exam.steps.find((s) => s.status === 'failed')?.key || null))

  const hasActionable = exam.steps.some((s) => isActionableStep(s.status))
  const awaitingRole = exam.roleExamAccess?.status === 'pending_review'
  if (hasActionable) exam.status = exam.steps.some((s) => s.status === 'in_progress') ? 'in_progress' : 'ready'
  else if (awaitingRole) exam.status = 'in_progress'
  else if (role?.status === 'passed') exam.status = 'passed'
  else if (exam.steps.some((s) => s.status === 'failed')) exam.status = 'failed'
  else exam.status = exam.status || 'locked'

  return true
}

async function normalizeExamPipeline(application) {
  const exam = application.review?.exam
  if (!exam) return false
  if (!Array.isArray(exam?.steps) || !exam.steps.length) {
    return migrateLegacyExamToPipeline(application)
  }

  let changed = false
  const general = exam.steps.find((step) => step.key === 'general')
  const iq = exam.steps.find((step) => step.key === 'iq')
  const role = exam.steps.find((step) => step.key === 'role')
  exam.roleExamAccess = exam.roleExamAccess || { status: 'locked' }

  // Stage 1 ("allow General + IQ"): both unlocked at once, either order.
  const stage1Granted = Boolean(
    exam.status && exam.status !== 'locked'
      ? (general?.status !== 'locked' || iq?.status !== 'locked' || hasSubmittedAttempt(general) || hasSubmittedAttempt(iq) || (general?.attempts?.length || 0) > 0 || (iq?.attempts?.length || 0) > 0)
      : false
  )
  if (general && stage1Granted && general.status === 'locked' && !(general.attempts?.length) && !hasSubmittedAttempt(general)) {
    general.status = 'ready'
    changed = true
  }
  if (iq && stage1Granted && iq.status === 'locked' && !(iq.attempts?.length) && !hasSubmittedAttempt(iq)) {
    iq.status = 'ready'
    changed = true
  }

  // Stage 2: Role unlocks only after HR approval.
  if (exam.roleExamAccess.status === 'approved' && role && role.status === 'locked' && !(role.attempts?.length)) {
    role.status = 'ready'
    changed = true
  }

  // After BOTH General and IQ are submitted, hold for HR role-exam approval (HR has final say).
  if (general && iq && role && hasSubmittedAttempt(general) && hasSubmittedAttempt(iq) && role.status === 'locked' && !(role.attempts?.length)) {
    if (exam.roleExamAccess.status !== 'approved') {
      if (exam.roleExamAccess.status !== 'pending_review') {
        exam.roleExamAccess.status = 'pending_review'
        changed = true
      }
    } else {
      role.status = 'ready'
      changed = true
    }
  }

  const actionable = exam.steps.find((step) => isActionableStep(step.status))
  if (actionable) {
    if (exam.currentStep !== actionable.key) { exam.currentStep = actionable.key; changed = true }
    if (exam.status !== (actionable.status === 'in_progress' ? 'in_progress' : 'ready')) {
      exam.status = actionable.status === 'in_progress' ? 'in_progress' : 'ready'
      changed = true
    }
  } else {
    const roleAwaitingHr = role?.status === 'locked' &&
      hasSubmittedAttempt(iq) &&
      exam.roleExamAccess.status !== 'approved'
    if (roleAwaitingHr) {
      if (exam.currentStep !== 'role') { exam.currentStep = 'role'; changed = true }
      if (exam.status !== 'in_progress') { exam.status = 'in_progress'; changed = true }
    } else if (role?.status === 'passed') {
      if (exam.currentStep !== null) { exam.currentStep = null; changed = true }
      if (exam.status !== 'passed') { exam.status = 'passed'; changed = true }
    } else {
      const failed = exam.steps.find((step) => step.status === 'failed')
      if (failed) {
        if (exam.currentStep !== failed.key) { exam.currentStep = failed.key; changed = true }
        if (exam.status !== 'failed') { exam.status = 'failed'; changed = true }
      }
    }
  }

  return changed
}

/** HR approves the required details. Exam access is a separate decision. */
export async function approveCredentials(req, res) {
  const application = await findApplication(req.params.id)
  ensureApplicationOpen(application)
  const user = await User.findById(application.user).select('firstName email')
  if (!user) throw new ApiError(404, 'Applicant account not found.')

  if (application.review?.credentials?.status === 'approved') {
    return res.json({
      application: application.toJSON(),
      emailSent: false,
      message: 'Credentials were already approved.',
    })
  }

  const byName = await actorName(req)
  const at = new Date()

  application.review.credentials.status = 'approved'
  application.review.credentials.by = req.auth.id
  application.review.credentials.byName = byName
  application.review.credentials.at = at
  application.review.credentials.note = cleanString(req.body?.note, 2000)
  application.timeline.push({
    status: application.status,
    note: 'Credentials approved.',
    at,
    by: req.auth.id,
    byName,
  })
  await application.save()

  let emailSent = true
  try {
    await sendCredentialsApprovedEmail({
      to: application.email || user.email,
      firstName: application.firstName || user.firstName,
      position: application.position,
    })
  } catch (error) {
    emailSent = false
    console.error(`Credentials-approved email failed: ${error.message}`)
  }

  res.json({
    application: application.toJSON(),
    emailSent,
    message: emailSent
      ? 'Credentials approved. HR can now allow the exam.'
      : 'Credentials approved. The email could not be sent, but HR can now allow the exam.',
  })
}

/** Stage 1 HR approval: allow the applicant to take General + IQ (either order). */
export async function allowExam(req, res) {
  const application = await findApplication(req.params.id)
  ensureApplicationOpen(application)

  if (application.review?.credentials?.status !== 'approved') {
    throw new ApiError(400, 'Approve the credentials before allowing the exam.')
  }

  if (!application.review) application.review = {}
  if (!application.review.exam) application.review.exam = {}
  const exam = application.review.exam

  // Migrate legacy single-exam records into the 3-step pipeline.
  await normalizeExamPipeline(application)

  if (Array.isArray(exam.steps) && exam.steps.length) {
    const general = exam.steps.find((step) => step.key === 'general')
    const iq = exam.steps.find((step) => step.key === 'iq')
    const role = exam.steps.find((step) => step.key === 'role')
    const legacyRoleOnly = Boolean(
      role && (role.attempts?.length || role.submittedAt) &&
      !hasSubmittedAttempt(general) && !(general?.attempts?.length) &&
      !hasSubmittedAttempt(iq) && !(iq?.attempts?.length)
    )
    const awaitingRoleApproval = exam.roleExamAccess?.status === 'pending_review'
    const stage1AlreadyOpen = ['general', 'iq'].some((key) => {
      const step = exam.steps.find((candidate) => candidate.key === key)
      return isActionableStep(step?.status) || hasSubmittedAttempt(step) || (step?.attempts?.length || 0) > 0
    })

    // Legacy role-only case: move applicant to the new sequence (keep old role history).
    if (legacyRoleOnly && !awaitingRoleApproval && exam.roleExamAccess?.status !== 'approved') {
      if (general) { general.status = hasSubmittedAttempt(general) ? general.status : 'ready'; general.secondChance = general.secondChance || {} }
      if (iq) { iq.status = hasSubmittedAttempt(iq) ? iq.status : 'ready'; iq.secondChance = iq.secondChance || {} }
      exam.roleExamAccess = { status: 'locked' }
      exam.currentStep = !hasSubmittedAttempt(general) ? 'general' : (!hasSubmittedAttempt(iq) ? 'iq' : 'role')
      exam.status = 'ready'
      application.timeline.push({
        status: application.status,
        note: 'Exam sequence updated: General and IQ are now available (either order). HR will approve Role-based after both are reviewed.',
        at: new Date(),
        by: req.auth.id,
        byName: await actorName(req),
      })
      await application.save()
      let emailSent = true
      try {
        await sendExamReadyEmail({
          to: application.email,
          firstName: application.firstName,
          position: application.position,
          examUrl: examUrlFor(application),
        })
      } catch (error) {
        emailSent = false
        console.error(`Exam-ready email failed: ${error.message}`)
      }
      return res.json({
        application: application.toJSON(),
        emailSent,
        message: emailSent
          ? 'Exam sequence updated. Applicant can now take the General and IQ exams (either order).'
          : 'Exam sequence updated. Applicant can now take the General and IQ exams (email not sent).',
      })
    }

    if (stage1AlreadyOpen || awaitingRoleApproval || exam.roleExamAccess?.status === 'approved') {
      return res.json({
        application: application.toJSON(),
        emailSent: false,
        message: awaitingRoleApproval || exam.roleExamAccess?.status === 'approved'
          ? 'General and IQ are already in progress/review. Use Stage 2 for the Role-based exam.'
          : 'This applicant already has General/IQ exam access.',
      })
    }
  } else if (['ready', 'in_progress'].includes(exam.status) || exam.attempts?.length) {
    return res.json({
      application: application.toJSON(),
      emailSent: false,
      message: 'This applicant already has exam access.',
    })
  }
  if (['passed', 'failed'].includes(exam.status) && (!exam.steps || !exam.steps.length)) {
    throw new ApiError(400, 'This applicant has already submitted an exam. Use the retake review instead.')
  }

  const resolved = await resolveExamPipelineForApplication(application)
  if (resolved.missingStage1?.length) {
    throw new ApiError(400, `Cannot allow the exam. Publish and set an active version for: ${resolved.missingStage1.join(', ')}.`)
  }
  const byName = await actorName(req)
  const at = new Date()

  const publishedFor = (key) => {
    const examDoc = resolved[key]
    if (examDoc) {
      return {
        exam: examDoc._id,
        examVersion: examDoc.version,
        setKey: examDoc.roleKey,
        setVersion: String(examDoc.version),
      }
    }
    const fallback = key === 'general' ? resolved.fallbackGeneral : key === 'iq' ? resolved.fallbackIq : resolved.fallbackRole
    return {
      exam: undefined,
      examVersion: undefined,
      setKey: fallback?.setKey,
      setVersion: fallback?.setVersion || 'file',
    }
  }

  exam.status = 'ready'
  exam.currentStep = 'general'
  exam.roleExamAccess = { status: 'locked' }
  exam.steps = STEP_KEYS.map((key) => ({
    key,
    status: key === 'role' ? 'locked' : 'ready',
    ...publishedFor(key),
    attempts: [],
    secondChance: {},
  }))
  application.timeline.push({
    status: application.status,
    note: 'Stage 1 exam access allowed: General and IQ (either order). Role-based requires HR approval after both are reviewed.',
    at,
    by: req.auth.id,
    byName,
  })
  await application.save()

  let emailSent = true
  try {
    await sendExamReadyEmail({
      to: application.email,
      firstName: application.firstName,
      position: application.position,
      examUrl: examUrlFor(application),
    })
  } catch (error) {
    emailSent = false
    console.error(`Exam-ready email failed: ${error.message}`)
  }

  res.json({
    application: application.toJSON(),
    emailSent,
    message: emailSent
      ? 'General and IQ exams are now available (either order). The applicant was notified by email.'
      : 'General and IQ exams are now available. The email could not be sent, but the exams are open in the portal.',
  })
}

/** HR unlocks the Role-based step after reviewing General + IQ (HR has final say). */
export async function allowRoleExam(req, res) {
  const application = await findApplication(req.params.id)
  ensureApplicationOpen(application)

  if (application.review?.credentials?.status !== 'approved') {
    throw new ApiError(400, 'Approve the credentials before allowing the Role-based exam.')
  }

  const exam = application.review?.exam
  if (!exam) throw new ApiError(400, 'The applicant has not been allowed to take exams yet.')
  await normalizeExamPipeline(application)
  const steps = pipelineSteps(application)
  const general = steps.find((step) => step.key === 'general')
  const iq = steps.find((step) => step.key === 'iq')
  const role = steps.find((step) => step.key === 'role')

  if (!hasSubmittedAttempt(general)) {
    throw new ApiError(400, 'The applicant must submit the General exam before Role-based access can be approved.')
  }
  if (!hasSubmittedAttempt(iq)) {
    throw new ApiError(400, 'The applicant must submit the IQ exam before Role-based access can be approved.')
  }

  if (exam.roleExamAccess?.status === 'approved' ||
      ['ready', 'in_progress', 'submitted', 'passed', 'failed'].includes(role?.status)) {
    return res.json({
      application: application.toJSON(),
      emailSent: false,
      message: 'The Role-based exam is already unlocked.',
    })
  }

  // Stage 2: ensure a Role-based exam source exists (DB published or root fallback).
  const resolved = await resolveExamPipelineForApplication(application)
  const activeRoleExam = resolved.role
  const fallbackRole = resolved.fallbackRole
  if (!activeRoleExam && !fallbackRole) {
    throw new ApiError(400, 'Cannot allow the Role-based exam. Publish and set an active Role-based exam version for this position.')
  }

  const byName = await actorName(req)
  const at = new Date()
  exam.roleExamAccess = {
    status: 'approved',
    by: req.auth.id,
    byName,
    at,
    note: cleanString(req.body?.note, 2000),
  }
  const liveRole = exam.steps?.find((step) => step.key === 'role')
  if (liveRole) {
    liveRole.status = 'ready'
    if (activeRoleExam) {
      liveRole.exam = activeRoleExam._id
      liveRole.examVersion = activeRoleExam.version
      liveRole.setKey = activeRoleExam.roleKey
      liveRole.setVersion = String(activeRoleExam.version)
    } else if (fallbackRole && !liveRole.setKey) {
      liveRole.exam = undefined
      liveRole.examVersion = undefined
      liveRole.setKey = fallbackRole.setKey
      liveRole.setVersion = fallbackRole.setVersion || 'file'
    }
  }
  exam.status = 'in_progress'
  exam.currentStep = 'role'
  application.timeline.push({
    status: application.status,
    note: 'Role-based exam approved and unlocked by HR after General + IQ review.',
    at,
    by: req.auth.id,
    byName,
  })
  await application.save()

  let emailSent = true
  try {
    await sendExamReadyEmail({
      to: application.email,
      firstName: application.firstName,
      position: application.position,
      examUrl: examUrlFor(application),
    })
  } catch (error) {
    emailSent = false
    console.error(`Role-exam-ready email failed: ${error.message}`)
  }

  res.json({
    application: application.toJSON(),
    emailSent,
    message: emailSent
      ? 'Role-based exam approved. The applicant was notified by email.'
      : 'Role-based exam approved. The email could not be sent, but it is open in the portal.',
  })
}

/** HR sees the credential decision and exam state on the application profile. */
export async function getCredentialsReview(req, res) {
  const application = await findApplication(req.params.id)
  const userExists = await User.exists({ _id: application.user })
  if (!userExists) throw new ApiError(404, 'Applicant account not found.')

  if (await normalizeExamPipeline(application)) await application.save()
  const exam = application.review?.exam || {}
  const steps = pipelineSteps(application)
  const attemptsUsed = steps.reduce((sum, step) => sum + (step.attempts?.length || 0), 0)
  const general = steps.find((step) => step.key === 'general')
  const iq = steps.find((step) => step.key === 'iq')
  const role = steps.find((step) => step.key === 'role')
  const stage1Allowed = [general, iq].some((step) =>
    ['ready', 'in_progress', 'submitted', 'passed', 'failed'].includes(step?.status) || (step?.attempts?.length || 0) > 0
  )
  res.json({
    status: application.review?.credentials?.status || 'pending',
    byName: application.review?.credentials?.byName || '',
    at: application.review?.credentials?.at || null,
    examStatus: exam.status || 'locked',
    examAllowed: ['ready', 'in_progress'].includes(exam.status) || steps.some((step) =>
      ['ready', 'in_progress'].includes(step.status) || step.attempts?.length
    ),
    stage1Allowed,
    roleExamAccess: exam.roleExamAccess?.status || 'locked',
    canAllowRoleExam: Boolean(
      hasSubmittedAttempt(general) &&
      hasSubmittedAttempt(iq) &&
      exam.roleExamAccess?.status !== 'approved' &&
      !['ready', 'in_progress', 'submitted', 'passed', 'failed'].includes(role?.status)
    ),
    attemptsUsed,
    steps: steps.map((step) => ({
      key: step.key,
      label: step.label,
      status: step.status,
      examSetKey: step.setKey || '',
      examSetVersion: step.examVersion || step.setVersion || '',
      attemptsUsed: step.attempts?.length || 0,
      secondChanceGranted: Boolean(step.secondChance?.granted),
      submittedAt: step.submittedAt || null,
    })),
  })
}

/** HR list of exam attempts for one application. No answer data here. */
export async function listAttempts(req, res) {
  const application = await findApplication(req.params.id)
  const steps = pipelineSteps(application)
  const attempts = await ExamAttempt.find({ application: application._id })
    .sort({ step: 1, attempt: 1 })
    .select('step attempt submittedAt score total passed late reviewedAt')
    .lean()

  const iqSubmitted = attempts.some((item) => item.step === 'iq' && item.submittedAt)

  res.json(
    attempts
      .filter((item) => {
        const stepKey = item.step === 'legacy' ? 'role' : item.step
        // Show/report General exam results for HR review only after the applicant has taken the IQ exam.
        if (stepKey === 'general' && !iqSubmitted) return false
        return true
      })
      .map((item) => {
        const stepKey = item.step === 'legacy' ? 'role' : item.step
        const step = steps.find((candidate) => candidate.key === stepKey)
        return {
          id: String(item._id),
          step: stepKey,
          stepLabel: STEP_LABELS[stepKey] || 'Role-based',
          attempt: item.attempt,
          submittedAt: item.submittedAt || null,
          score: item.score,
          total: item.total,
          passed: Boolean(item.passed),
          late: Boolean(item.late),
          reviewedAt: item.reviewedAt || null,
          secondChanceGranted: Boolean(step?.secondChance?.granted),
        }
      })
  )
}

/** HR-wide exam list. Only summaries; answer sheets load on demand. */
export async function listAllAttempts(req, res) {
  const { page, limit, skip } = pagination(req.query, { defaultLimit: 50 })
  const [attempts, groupedCounts] = await Promise.all([
    ExamAttempt.find()
      .populate({ path: 'application', select: 'firstName lastName position status review' })
      .sort({ submittedAt: -1, startedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ExamAttempt.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          inProgress: { $sum: { $cond: [{ $eq: [{ $ifNull: ['$submittedAt', null] }, null] }, 1, 0] } },
          needsReview: {
            $sum: {
              $cond: [
                { $and: [{ $ne: [{ $ifNull: ['$submittedAt', null] }, null] }, { $eq: [{ $ifNull: ['$reviewedAt', null] }, null] }] },
                1,
                0,
              ],
            },
          },
          passed: { $sum: { $cond: ['$passed', 1, 0] } },
        },
      },
    ]),
  ])

  const items = attempts
    .filter((attempt) => attempt.application)
    .map((attempt) => ({
      id: String(attempt._id),
      applicationId: String(attempt.application._id),
      applicant: `${attempt.application.firstName} ${attempt.application.lastName}`.trim(),
      position: attempt.application.position,
      step: attempt.step === 'legacy' ? 'role' : (attempt.step || 'role'),
      stepLabel: STEP_LABELS[attempt.step === 'legacy' ? 'role' : (attempt.step || 'role')] || 'Role-based',
      attempt: attempt.attempt,
      setKey: attempt.setKey,
      setVersion: attempt.setVersion,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      submittedAt: attempt.submittedAt || null,
      late: Boolean(attempt.late),
      score: attempt.score,
      total: attempt.total,
      passed: Boolean(attempt.passed),
      reviewedAt: attempt.reviewedAt || null,
      secondChanceGranted: Boolean(attempt.application.review?.exam?.secondChance?.granted),
    }))

  const counts = groupedCounts[0]
    ? {
        total: groupedCounts[0].total,
        inProgress: groupedCounts[0].inProgress,
        needsReview: groupedCounts[0].needsReview,
        passed: groupedCounts[0].passed,
      }
    : { total: 0, inProgress: 0, needsReview: 0, passed: 0 }
  const total = counts.total

  res.json({
    settings: examSettings(),
    counts,
    items,
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  })
}

/** Applicant state: eligibility, resume data and latest result. */
export async function getApplicantExam(req, res) {
  const application = await findApplication(req.params.id)
  ensureApplicantOwner(req, application)
  ensureApplicationOpen(application)

  if (await normalizeExamPipeline(application)) await application.save()

  // Reflect the HR-selected active version for steps that haven't been started yet.
  const examState = application.review?.exam
  if (Array.isArray(examState?.steps)) {
    let repinned = false
    for (const step of examState.steps) {
      if (step.status !== 'ready' || (step.attempts?.length || 0) > 0) continue
      const existing = await ExamAttempt.countDocuments({ application: application._id, step: step.key })
      if (existing > 0) continue
      const resolved = await resolveExamPipelineForApplication(application)
      const activeExam = resolved[step.key]
      if (activeExam && String(step.exam) !== String(activeExam._id)) {
        step.exam = activeExam._id
        step.examVersion = activeExam.version
        step.setKey = activeExam.roleKey
        step.setVersion = String(activeExam.version)
        repinned = true
      }
    }
    if (repinned) await application.save()
  }

  const pipeline = pipelineSteps(application)
  const attempts = await ExamAttempt.find({ application: application._id })
    .sort({ step: 1, attempt: -1 })
    .select('step attempt startedAt expiresAt submittedAt late answers')
    .lean()

  const steps = await Promise.all(pipeline.map(async (step) => {
    const stepKey = step.key
    const stepAttempts = attempts.filter((attempt) =>
      (attempt.step === 'legacy' ? 'role' : attempt.step) === stepKey
    )
    const active = stepAttempts.find((attempt) => !attempt.submittedAt)
    const latest = stepAttempts.find((attempt) => attempt.submittedAt)
    let durationMinutes = examSettings().durationMinutes
    let questionCount = null
    if (step.exam || step.setKey) {
      const set = step.exam
        ? await setForAttempt({ exam: step.exam, setKey: step.setKey, setVersion: step.setVersion })
        : await setForApplication(application)
      durationMinutes = set?.durationMinutes || durationMinutes
      questionCount = set?.questions?.length || null
    }
    return {
      key: stepKey,
      label: step.label,
      status: step.status,
      durationMinutes,
      questionCount,
      attemptsUsed: stepAttempts.length,
      secondChanceGranted: Boolean(step.secondChance?.granted),
      submittedAt: latest?.submittedAt || step.submittedAt || null,
      activeAttempt: active
        ? {
            id: String(active._id),
            attempt: active.attempt,
            expiresAt: active.expiresAt,
            answers: active.answers || [],
          }
        : null,
      latestSubmission: latest
        ? { submittedAt: latest.submittedAt, late: Boolean(latest.late), attempt: latest.attempt }
        : null,
    }
  }))

  const current = steps.find((step) => ['ready', 'in_progress'].includes(step.status)) || null
  const roleAccess = application.review?.exam?.roleExamAccess || {}
  const general = steps.find((step) => step.key === 'general')
  const iq = steps.find((step) => step.key === 'iq')
  const role = steps.find((step) => step.key === 'role')
  const roleAlreadyUnlocked = role && ['ready', 'in_progress', 'submitted', 'passed', 'failed'].includes(role.status)
  const awaitingRoleApproval = Boolean(
    general?.submittedAt &&
    iq?.submittedAt &&
    role?.status === 'locked' &&
    roleAccess.status !== 'approved'
  )
  const awaitingHrReviewForStep = awaitingRoleApproval ? 'iq' : null
  const canStartGeneral = Boolean(general?.status === 'ready' || general?.status === 'in_progress')
  const canStartIq = Boolean(iq?.status === 'ready' || iq?.status === 'in_progress')
  const canStartRole = Boolean(
    roleAccess.status === 'approved' &&
    (role?.status === 'ready' || role?.status === 'in_progress')
  )
  const next = steps.find((step) => ['ready', 'in_progress'].includes(step.status))
  res.json({
    credentialsApproved: application.review?.credentials?.status === 'approved',
    examStatus: application.review?.exam?.status || 'locked',
    pipelineStatus: steps.every((step) => step.status === 'passed')
      ? 'passed'
      : steps.some((step) => ['ready', 'in_progress'].includes(step.status)) || awaitingRoleApproval
        ? 'in_progress'
        : 'locked',
    currentStep: current?.key || null,
    nextStep: next?.key || (awaitingRoleApproval ? 'role' : null),
    roleExamAccess: {
      status: roleAlreadyUnlocked && roleAccess.status === 'locked'
        ? 'approved'
        : roleAccess.status || 'locked',
      byName: roleAccess.byName || '',
      at: roleAccess.at || null,
      note: roleAccess.note || '',
    },
    canStartGeneral,
    canStartIq,
    canStartRole,
    awaitingRoleApproval,
    awaitingHrReviewForStep,
    steps,
  })
}

/** Start (or resume) an attempt. Questions are returned without correct answers. */
export async function startExam(req, res) {
  const application = await findApplication(req.params.id)
  ensureApplicantOwner(req, application)
  ensureApplicationOpen(application)
  if (await normalizeExamPipeline(application)) await application.save()

  const exam = application.review?.exam || {}
  if (application.review?.credentials?.status !== 'approved') {
    throw new ApiError(403, 'Your exam is not open yet. Wait for HR to approve your credentials.')
  }

  const steps = pipelineSteps(application)

  // Resume any in-progress attempt first (one active attempt at a time).
  let activeAttempt = await ExamAttempt.findOne({
    application: application._id,
    submittedAt: null,
  }).sort({ startedAt: -1 })

  let step = null
  if (activeAttempt) {
    const activeKey = activeAttempt.step === 'legacy' ? 'role' : activeAttempt.step
    step = steps.find((candidate) => candidate.key === activeKey) || null
    if (!step) throw new ApiError(400, 'The in-progress exam step could not be found.')
    const requestedStep = req.body?.step
    if (requestedStep && requestedStep !== step.key) {
      throw new ApiError(400, `You already have a ${step.label} exam in progress. Resume it before starting another step.`)
    }
  } else {
    const requestedStep = req.body?.step
    const actionable = steps.filter((candidate) => ['ready', 'in_progress'].includes(candidate.status))
    if (!actionable.length) throw new ApiError(403, 'No exam step is available right now.')

    if (requestedStep) {
      step = actionable.find((candidate) => candidate.key === requestedStep) || null
      if (!step) {
        const exists = steps.find((candidate) => candidate.key === requestedStep)
        if (exists) throw new ApiError(403, `The ${exists.label} exam is not available yet.`)
        throw new ApiError(400, 'Unknown exam step.')
      }
    } else {
      const general = steps.find((candidate) => candidate.key === 'general')
      const iq = steps.find((candidate) => candidate.key === 'iq')
      const role = actionable.find((candidate) => candidate.key === 'role')
      const stage1Done = hasSubmittedAttempt(general) && hasSubmittedAttempt(iq)
      // Stage 2 takes precedence once unlocked and Stage 1 is complete.
      if (role && (exam.roleExamAccess?.status === 'approved' || stage1Done)) {
        step = role
      } else {
        // Stage 1: prefer General, then IQ (either order is still allowed by explicit request).
        step = actionable.find((candidate) => candidate.key === 'general')
          || actionable.find((candidate) => candidate.key === 'iq')
          || role
          || actionable[0]
      }
    }

    if (step.key === 'role') {
      const roleAccess = exam.roleExamAccess
      const roleWasPreserved = step.status === 'ready' || step.status === 'in_progress'
      if (roleAccess?.status !== 'approved' && !roleWasPreserved) {
        throw new ApiError(403, 'The Role-based exam is locked until HR approves it.')
      }
    }
  }

  const stepQuery = step.key === 'role'
    ? { $in: ['role', 'legacy'] }
    : step.key
  let attempt = activeAttempt && ((activeAttempt.step === 'legacy' ? 'role' : activeAttempt.step) === step.key)
    ? activeAttempt
    : await ExamAttempt.findOne({
      application: application._id,
      step: stepQuery,
      submittedAt: null,
    }).sort({ attempt: -1 })
  if (!attempt) {
    // For a step that hasn't been started, use the currently active published version or root fallback.
    const stepState = exam.steps?.find((candidate) => candidate.key === step.key) || step
    const existingAttempts = await ExamAttempt.countDocuments({ application: application._id, step: stepQuery })
    if (existingAttempts === 0 && ['ready', 'in_progress'].includes(stepState.status)) {
      const resolved = await resolveExamPipelineForApplication(application)
      const activeExam = resolved[step.key]
      if (activeExam) {
        if (stepState.exam?.toString() !== String(activeExam._id)) {
          stepState.exam = activeExam._id
          stepState.examVersion = activeExam.version
          stepState.setKey = activeExam.roleKey
          stepState.setVersion = String(activeExam.version)
        }
      } else {
        const fallback = step.key === 'general' ? resolved.fallbackGeneral : step.key === 'iq' ? resolved.fallbackIq : resolved.fallbackRole
        if (!fallback) {
          throw new ApiError(400, `The ${step.label} exam is not available. Ask HR to publish and set an active version.`)
        }
        if (!stepState.setKey) {
          stepState.setKey = fallback.setKey
          stepState.setVersion = fallback.setVersion || 'file'
        }
      }
    }
    const stepAttempts = await ExamAttempt.countDocuments({
      application: application._id,
      step: stepQuery,
    })
    if (stepAttempts >= MAX_ATTEMPTS) {
      throw new ApiError(403, `You have used both attempts for the ${step.label} exam.`)
    }
    if (stepAttempts === 1 && !step.secondChance?.granted) {
      throw new ApiError(403, 'This step was submitted. HR will review it before a retake is offered.')
    }

    const set = stepState.exam
      ? await setForAttempt({ exam: stepState.exam, setKey: stepState.setKey, setVersion: stepState.setVersion })
      : await setForAttempt({ setKey: stepState.setKey || step.setKey, setVersion: stepState.setVersion || step.setVersion })
    if (!set) throw new ApiError(500, 'The question set for this exam is no longer available.')
    const now = new Date()
    const settings = examSettings()
    const durationMinutes = set.durationMinutes || settings.durationMinutes

    attempt = await ExamAttempt.create({
      application: application._id,
      user: application.user,
      step: step.key,
      attempt: stepAttempts + 1,
      exam: stepState.exam || undefined,
      examVersion: stepState.examVersion || undefined,
      setKey: set.setKey,
      setVersion: set.version,
      startedAt: now,
      expiresAt: new Date(now.getTime() + durationMinutes * 60 * 1000),
      answers: Array(set.questions.length).fill(-1),
      total: set.questions.length,
    })
    if (exam.steps?.length) {
      const liveStep = exam.steps.find((candidate) => candidate.key === step.key)
      liveStep.attempts.push(attempt._id)
      liveStep.status = 'in_progress'
      exam.status = 'in_progress'
      exam.currentStep = step.key
    } else {
      exam.attempts.push(attempt._id)
      exam.status = 'in_progress'
    }
    await application.save()
  }

  const set = await setForAttempt(attempt)
  if (!set) throw new ApiError(500, 'The question set for this exam is no longer available.')

  res.json({
    attemptId: String(attempt._id),
    attempt: attempt.attempt,
    step: step.key,
    stepLabel: step.label,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    durationMinutes: set.durationMinutes || examSettings().durationMinutes,
    questions: publicQuestions(set),
    answers: attempt.answers || [],
  })
}

/** Grade on the server and move the exam into HR review. */
export async function submitExam(req, res) {
  const application = await findApplication(req.params.id)
  ensureApplicantOwner(req, application)
  ensureApplicationOpen(application)
  if (await normalizeExamPipeline(application)) await application.save()

  const attempts = await ExamAttempt.find({
    application: application._id,
    submittedAt: null,
  }).sort({ startedAt: -1, attempt: -1 })
  const attempt = attempts[0] || null
  if (!attempt) throw new ApiError(400, 'There is no exam in progress to submit.')

  const pipeline = pipelineSteps(application)
  const currentKey = attempt.step === 'legacy' ? 'role' : attempt.step
  const general = pipeline.find((step) => step.key === 'general')
  const iq = pipeline.find((step) => step.key === 'iq')
  const hasPipeline = Boolean(general && iq)
  if (hasPipeline && currentKey === 'role' && (!hasSubmittedAttempt(general) || !hasSubmittedAttempt(iq))) {
    throw new ApiError(400, 'Finish the General and IQ exams before submitting the Role-based exam.')
  }

  const set = await setForAttempt(attempt)
  if (!set) throw new ApiError(500, 'The question set for this exam is no longer available.')

  const answers = req.body?.answers
  if (!Array.isArray(answers) || answers.length !== set.questions.length) {
    throw new ApiError(400, `Answer all ${set.questions.length} questions before submitting.`)
  }
  const valid = answers.every((value, index) =>
    Number.isInteger(value) && value >= -1 && value < set.questions[index].options.length
  )
  if (!valid) throw new ApiError(400, 'One or more answers are not valid. Try again.')

  const now = new Date()
  const result = grade(set, answers, set.passingPercent)
  attempt.answers = answers
  attempt.score = result.score
  attempt.total = result.total
  attempt.passed = result.passed
  attempt.submittedAt = now
  attempt.late = now > new Date(attempt.expiresAt)
  await attempt.save()

  const liveExam = application.review.exam
  let nextStepUnlocked = false
  let nextStep = null
  let awaitingHrReview = false

  if (liveExam.steps?.length) {
    const liveStep = liveExam.steps.find((step) => step.key === attempt.step || (attempt.step === 'legacy' && step.key === 'role'))
    if (liveStep) {
      liveStep.status = result.passed ? 'passed' : 'failed'
      liveStep.submittedAt = now
    }

    const generalStep = liveExam.steps.find((step) => step.key === 'general')
    const iqStep = liveExam.steps.find((step) => step.key === 'iq')
    const roleStep = liveExam.steps.find((step) => step.key === 'role')
    const generalDone = hasSubmittedAttempt(generalStep)
    const iqDone = hasSubmittedAttempt(iqStep)

    // Stage 1: General and IQ are independent (either order). Unlocking the other is not required
    // because Stage 1 already unlocked both; we only wait for HR after BOTH are submitted.
    if (liveStep?.key === 'general' || liveStep?.key === 'iq') {
      const otherKey = liveStep.key === 'general' ? 'iq' : 'general'
      const other = otherKey === 'iq' ? iqStep : generalStep
      const otherDone = otherKey === 'iq' ? iqDone : generalDone

      if (generalDone && iqDone && roleStep) {
        const roleWasAlreadyUnlocked = ['ready', 'in_progress', 'submitted', 'passed', 'failed'].includes(roleStep.status) ||
          liveExam.roleExamAccess?.status === 'approved'
        if (!roleWasAlreadyUnlocked) {
          roleStep.status = 'locked'
          liveExam.roleExamAccess = liveExam.roleExamAccess || {}
          liveExam.roleExamAccess.status = 'pending_review'
        }
        awaitingHrReview = !roleWasAlreadyUnlocked
        nextStep = 'role'
        nextStepUnlocked = roleWasAlreadyUnlocked
        liveExam.currentStep = roleWasAlreadyUnlocked ? 'role' : null
        liveExam.status = 'in_progress'
      } else if (other && !otherDone && ['ready', 'in_progress'].includes(other.status)) {
        // Other Stage-1 exam is still available (either order).
        nextStepUnlocked = true
        nextStep = otherKey
        liveExam.currentStep = otherKey
        liveExam.status = 'in_progress'
      } else {
        liveExam.currentStep = liveStep.key
        liveExam.status = liveStep.status === 'failed' ? 'failed' : 'in_progress'
      }
    } else {
      // Role-based (or legacy single exam) outcome is the pipeline outcome.
      if (result.passed) {
        liveExam.status = 'passed'
        liveExam.currentStep = null
      } else {
        liveExam.status = 'failed'
        liveExam.currentStep = liveStep?.key || liveExam.currentStep
      }
    }
  } else {
    liveExam.status = result.passed ? 'passed' : 'failed'
    liveExam.submittedAt = now
  }
  application.timeline.push({
    status: application.status,
    note: `${STEP_LABELS[currentKey] || 'Exam'} exam submitted.`,
    at: now,
  })
  await application.save()

  res.json({
    submitted: true,
    step: currentKey,
    stepLabel: STEP_LABELS[currentKey] || 'Exam',
    attempt: attempt.attempt,
    passed: Boolean(attempt.passed),
    nextStepUnlocked,
    nextStep,
    awaitingHrReview,
    pipelineStatus: liveExam.status,
    submittedAt: attempt.submittedAt,
    late: attempt.late,
  })
}

/** HR-only answer review, including the correct answers for this attempt's version. */
export async function reviewAttempt(req, res) {
  const attempt = await ExamAttempt.findById(req.params.id)
  if (!attempt) throw new ApiError(404, 'Exam attempt not found.')
  const application = await Application.findById(attempt.application).select('firstName lastName position status review')
  if (!application) throw new ApiError(404, 'Application not found.')

  const set = await setForAttempt(attempt)
  if (!set) throw new ApiError(500, 'The question set for this attempt is no longer available.')

  const reviewer = attempt.reviewedBy
    ? await Admin.findById(attempt.reviewedBy).select('firstName lastName')
    : null
  const stepKey = attempt.step === 'legacy' ? 'role' : (attempt.step || 'role')
  const step = pipelineSteps(application).find((candidate) => candidate.key === stepKey)
  const secondChance = step?.secondChance || application.review?.exam?.secondChance || {}
  const settings = examSettings()
  const roleExamAccess = application.review?.exam?.roleExamAccess || { status: 'locked' }

  res.json({
    id: String(attempt._id),
    applicationId: String(application._id),
    applicant: `${application.firstName} ${application.lastName}`.trim(),
    position: application.position,
    applicationStatus: application.status,
    step: stepKey,
    stepLabel: STEP_LABELS[stepKey] || 'Role-based',
    attempt: attempt.attempt,
    setKey: attempt.setKey,
    setVersion: attempt.setVersion,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    submittedAt: attempt.submittedAt,
    late: Boolean(attempt.late),
    score: attempt.score,
    total: attempt.total,
    passingPercent: set.passingPercent || settings.passingPercent,
    durationMinutes: set.durationMinutes || settings.durationMinutes,
    passed: Boolean(attempt.passed),
    reviewedAt: attempt.reviewedAt || null,
    reviewedByName: reviewer ? `${reviewer.firstName} ${reviewer.lastName}`.trim() : '',
    reviewNote: attempt.reviewNote || '',
    secondChanceGranted: Boolean(secondChance.granted),
    secondChance: secondChance.granted
      ? { byName: secondChance.byName || 'HR', at: secondChance.at || null }
      : null,
    roleExamAccess: {
      status: roleExamAccess.status || 'locked',
      byName: roleExamAccess.byName || '',
      at: roleExamAccess.at || null,
      note: roleExamAccess.note || '',
    },
    canApproveRoleExam: Boolean(
      stepKey === 'iq' &&
      attempt.submittedAt &&
      hasSubmittedAttempt(pipelineSteps(application).find((s) => s.key === 'general')) &&
      hasSubmittedAttempt(pipelineSteps(application).find((s) => s.key === 'iq')) &&
      roleExamAccess.status !== 'approved' &&
      !['ready', 'in_progress', 'submitted', 'passed', 'failed'].includes(
        pipelineSteps(application).find((s) => s.key === 'role')?.status
      )
    ),
    canGrantRetake: Boolean(
      attempt.submittedAt &&
        !attempt.passed &&
        attempt.attempt === 1 &&
        !secondChance.granted &&
        !['Rejected', 'Hired'].includes(application.status)
    ),
    questions: set.questions.map((question, index) => ({
      id: question.id,
      prompt: question.prompt,
      options: question.options,
      answer: question.answer,
      selected: attempt.answers?.[index] ?? -1,
    })),
    answerKey: answerKey(set),
  })
}

/** HR may grant exactly one retake, and only after a failed first attempt. */
export async function grantRetake(req, res) {
  const attempt = await ExamAttempt.findById(req.params.id)
  if (!attempt) throw new ApiError(404, 'Exam attempt not found.')
  if (!attempt.submittedAt) throw new ApiError(400, 'This exam has not been submitted yet.')
  if (attempt.passed) throw new ApiError(400, 'Only a failed exam can be given a second chance.')
  if (attempt.attempt !== 1) throw new ApiError(400, 'This applicant has already used their second chance.')

  const application = await Application.findById(attempt.application)
  if (!application) throw new ApiError(404, 'Application not found.')
  ensureApplicationOpen(application)
  const stepKey = attempt.step === 'legacy' ? 'role' : (attempt.step || 'role')
  const liveExam = application.review.exam
  const liveStep = liveExam.steps?.find((step) => step.key === stepKey)
  if (liveStep?.secondChance?.granted || (!liveStep && liveExam.secondChance?.granted)) {
    throw new ApiError(400, 'A second chance has already been granted for this step.')
  }

  const byName = await actorName(req)
  const at = new Date()
  const secondChance = {
    granted: true,
    by: req.auth.id,
    byName,
    at,
    note: cleanString(req.body?.note, 2000),
  }
  if (liveStep) {
    liveStep.secondChance = secondChance
    liveStep.status = 'ready'
  } else {
    liveExam.secondChance = secondChance
  }
  liveExam.status = 'ready'
  liveExam.currentStep = stepKey
  application.timeline.push({
    status: application.status,
    note: `Second chance granted for the ${STEP_LABELS[stepKey]} exam.`,
    at,
    by: req.auth.id,
    byName,
  })
  await application.save()

  attempt.reviewedBy = req.auth.id
  attempt.reviewedAt = at
  attempt.reviewNote = cleanString(req.body?.note, 2000)
  await attempt.save()

  let emailSent = true
  try {
    await sendRetakeGrantedEmail({
      to: application.email,
      firstName: application.firstName,
      position: application.position,
      examUrl: examUrlFor(application),
      stepLabel: STEP_LABELS[stepKey],
    })
  } catch (error) {
    emailSent = false
    console.error(`Retake email failed: ${error.message}`)
  }

  res.json({
    application: application.toJSON(),
    emailSent,
    message: emailSent
      ? 'Second chance granted. The applicant was notified by email.'
      : 'Second chance granted. The applicant was notified in the portal, but the email could not be sent.',
  })
}

export async function saveAnswer(req,res) {
  const application = await findApplication(req.params.id)
  ensureApplicantOwner(req, application)
  ensureApplicationOpen(application)

  const attempt = await ExamAttempt.findOne({
    application: application._id,
    submittedAt: null,
  }).sort({ startedAt: -1 })
  if (!attempt) throw new ApiError(400, 'There is no exam in progress.')
  if (new Date() > attempt.expiresAt) throw new ApiError(400, 'Time is up.')

  const set = await setForAttempt(attempt)
  if (!set) throw new ApiError(500, 'The question set is no longer available.')

  const { index, value } = req.body || {}
  const question = Number.isInteger(index) ? set.questions[index] : null
  if (!question || !Number.isInteger(value) || value < 0 || value >= question.options.length) {
    throw new ApiError(400, 'That answer is not valid.')
  }

  await ExamAttempt.updateOne(
    { _id: attempt._id, submittedAt: null },
    { $set: { [`answers.${index}`]: value } },
  )
  res.json({ saved: true })
}
