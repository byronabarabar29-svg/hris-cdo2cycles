import { Application } from '../models/Application.js'
import { ExamAttempt } from '../models/ExamAttempt.js'
import { User } from '../models/User.js'
import { Admin } from '../models/Admin.js'
import { ApiError } from '../middleware/error.js'
import { cleanString } from '../utils/input.js'
import {
  examSettings,
  defaultSetKey,
  findSetKey,
  grade,
  publicQuestions,
  answerKey,
} from '../config/exams.js'
import { findPublishedExam, setForApplication, setForAttempt } from '../services/examSets.js'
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

const ensureApplicationOpen = (application) => {
  if (['Rejected', 'Hired'].includes(application.status)) {
    throw new ApiError(403, 'This application is closed, so the exam is no longer available.')
  }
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

/** HR separately allows an applicant with approved credentials to take the exam. */
export async function allowExam(req, res) {
  const application = await findApplication(req.params.id)
  ensureApplicationOpen(application)

  if (application.review?.credentials?.status !== 'approved') {
    throw new ApiError(400, 'Approve the credentials before allowing the exam.')
  }

  if (!application.review) application.review = {}
  if (!application.review.exam) application.review.exam = {}
  const exam = application.review.exam
  if (['ready', 'in_progress'].includes(exam.status) || exam.attempts?.length) {
    return res.json({
      application: application.toJSON(),
      emailSent: false,
      message: 'This applicant already has exam access.',
    })
  }
  if (['passed', 'failed'].includes(exam.status)) {
    throw new ApiError(400, 'This applicant has already submitted an exam. Use the retake review instead.')
  }

  const settings = examSettings()
  const published = await findPublishedExam(application.position)
  const byName = await actorName(req)
  const at = new Date()

  exam.status = 'ready'
  if (published) {
    exam.exam = published._id
    exam.examVersion = published.version
    exam.setKey = published.roleKey
    exam.setVersion = String(published.version)
  } else {
    exam.exam = undefined
    exam.examVersion = undefined
    exam.setKey = findSetKey(application.position) || defaultSetKey()
    exam.setVersion = String(settings.version)
  }
  application.timeline.push({
    status: application.status,
    note: 'Exam access allowed.',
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
      ? 'Exam access allowed. The applicant was notified by email.'
      : 'Exam access allowed. The email could not be sent, but the exam is open in the portal.',
  })
}

/** HR sees the credential decision and exam state on the application profile. */
export async function getCredentialsReview(req, res) {
  const application = await findApplication(req.params.id)
  const userExists = await User.exists({ _id: application.user })
  if (!userExists) throw new ApiError(404, 'Applicant account not found.')

  const set = await setForApplication(application)
  const exam = application.review?.exam || {}
  res.json({
    status: application.review?.credentials?.status || 'pending',
    byName: application.review?.credentials?.byName || '',
    at: application.review?.credentials?.at || null,
    examStatus: exam.status || 'locked',
    examAllowed: ['ready', 'in_progress'].includes(exam.status) || Boolean(exam.attempts?.length),
    attemptsUsed: exam.attempts?.length || 0,
    examSetKey: set?.setKey || exam.setKey || findSetKey(application.position) || defaultSetKey(),
    examSetTitle: set?.title || '',
    examSetVersion: set?.version || exam.setVersion || '',
    usingDefaultSet: !exam.exam && (set?.setKey || exam.setKey) === defaultSetKey(),
  })
}

/** HR list of exam attempts for one application. No answer data here. */
export async function listAttempts(req, res) {
  const application = await findApplication(req.params.id)
  const secondChanceGranted = Boolean(application.review?.exam?.secondChance?.granted)
  const attempts = await ExamAttempt.find({ application: application._id })
    .sort({ attempt: 1 })
    .select('attempt submittedAt score total passed late reviewedAt')
    .lean()

  res.json(
    attempts.map((item) => ({
      id: String(item._id),
      attempt: item.attempt,
      submittedAt: item.submittedAt || null,
      score: item.score,
      total: item.total,
      passed: Boolean(item.passed),
      late: Boolean(item.late),
      reviewedAt: item.reviewedAt || null,
      secondChanceGranted,
    }))
  )
}

/** HR-wide exam list. Only summaries; answer sheets load on demand. */
export async function listAllAttempts(req, res) {
  const attempts = await ExamAttempt.find()
    .populate({ path: 'application', select: 'firstName lastName position status review' })
    .sort({ submittedAt: -1, startedAt: -1 })
    .lean()

  const items = attempts
    .filter((attempt) => attempt.application)
    .map((attempt) => ({
      id: String(attempt._id),
      applicationId: String(attempt.application._id),
      applicant: `${attempt.application.firstName} ${attempt.application.lastName}`.trim(),
      position: attempt.application.position,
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

  const counts = {
    total: items.length,
    inProgress: items.filter((item) => !item.submittedAt).length,
    needsReview: items.filter((item) => item.submittedAt && !item.reviewedAt).length,
    passed: items.filter((item) => item.passed).length,
  }

  res.json({ settings: examSettings(), counts, items })
}

/** Applicant state: eligibility, resume data and latest result. */
export async function getApplicantExam(req, res) {
  const application = await findApplication(req.params.id)
  ensureApplicantOwner(req, application)

  const exam = application.review?.exam || {}
  const attempts = await ExamAttempt.find({ application: application._id })
    .sort({ attempt: -1 })
    .select('attempt startedAt expiresAt submittedAt score total passed late')
    .lean()
  const active = attempts.find((item) => !item.submittedAt)
  const latest = attempts.find((item) => item.submittedAt)
  const settings = examSettings()
  const set = await setForApplication(application)
  const passingPercent = set?.passingPercent || settings.passingPercent
  const durationMinutes = set?.durationMinutes || settings.durationMinutes

  res.json({
    credentialsApproved: application.review?.credentials?.status === 'approved',
    examStatus: exam.status || 'locked',
    setKey: exam.setKey || set?.setKey || '',
    setTitle: set?.title || '',
    usingPlaceholder: !exam.exam && (exam.setKey || set?.setKey) === defaultSetKey(),
    questionCount: set?.questions.length || null,
    secondChanceGranted: Boolean(exam.secondChance?.granted),
    attemptsUsed: attempts.length,
    passingPercent,
    durationMinutes,
    activeAttempt: active
      ? {
          id: String(active._id),
          attempt: active.attempt,
          expiresAt: active.expiresAt,
          answers: active.answers || [],
        }
      : null,
    latestResult: latest
      ? {
          attempt: latest.attempt,
          score: latest.score,
          total: latest.total,
          passed: latest.passed,
          submittedAt: latest.submittedAt,
          late: Boolean(latest.late),
        }
      : null,
  })
}

/** Start (or resume) an attempt. Questions are returned without correct answers. */
export async function startExam(req, res) {
  const application = await findApplication(req.params.id)
  ensureApplicantOwner(req, application)
  ensureApplicationOpen(application)

  const exam = application.review?.exam || {}
  if (application.review?.credentials?.status !== 'approved' || !['ready', 'in_progress'].includes(exam.status)) {
    throw new ApiError(403, 'Your exam is not open yet. Wait for HR to approve your credentials.')
  }

  let attempt = await ExamAttempt.findOne({ application: application._id, submittedAt: null }).sort({ attempt: -1 })
  if (!attempt) {
    if ((exam.attempts?.length || 0) >= MAX_ATTEMPTS) {
      throw new ApiError(403, 'You have used both exam attempts. HR will decide the next step.')
    }
    if (exam.attempts?.length === 1 && !exam.secondChance?.granted) {
      throw new ApiError(403, 'Your exam was submitted. HR will review it before any retake is offered.')
    }

    const set = await setForApplication(application)
    if (!set) throw new ApiError(500, 'The question set for this exam is no longer available.')
    const now = new Date()
    const settings = examSettings()
    const durationMinutes = set.durationMinutes || settings.durationMinutes

    attempt = await ExamAttempt.create({
      application: application._id,
      user: application.user,
      attempt: (exam.attempts?.length || 0) + 1,
      exam: exam.exam || undefined,
      examVersion: exam.examVersion || undefined,
      setKey: set.setKey,
      setVersion: set.version,
      startedAt: now,
      expiresAt: new Date(now.getTime() + durationMinutes * 60 * 1000),
      answers: Array(set.questions.length).fill(-1),
      total: set.questions.length,
    })
    exam.attempts.push(attempt._id)
    exam.status = 'in_progress'
    await application.save()
  }

  const set = await setForAttempt(attempt)
  if (!set) throw new ApiError(500, 'The question set for this exam is no longer available.')

  res.json({
    attemptId: String(attempt._id),
    attempt: attempt.attempt,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    passingPercent: set.passingPercent || examSettings().passingPercent,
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

  const attempt = await ExamAttempt.findOne({
    application: application._id,
    submittedAt: null,
  }).sort({ attempt: -1 })
  if (!attempt) throw new ApiError(400, 'There is no exam in progress to submit.')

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

  application.review.exam.status = result.passed ? 'passed' : 'failed'
  application.review.exam.submittedAt = now
  application.timeline.push({
    status: application.status,
    note: `Exam submitted: ${result.score}/${result.total}${result.passed ? ' (passed)' : ' (not passed)'}.`,
    at: now,
  })
  await application.save()

  res.json({
    attempt: attempt.attempt,
    score: result.score,
    total: result.total,
    passed: result.passed,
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
  const secondChance = application.review?.exam?.secondChance || {}
  const settings = examSettings()

  res.json({
    id: String(attempt._id),
    applicationId: String(application._id),
    applicant: `${application.firstName} ${application.lastName}`.trim(),
    position: application.position,
    applicationStatus: application.status,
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
  if (application.review?.exam?.secondChance?.granted) {
    throw new ApiError(400, 'A second chance has already been granted.')
  }

  const byName = await actorName(req)
  const at = new Date()
  application.review.exam.secondChance = {
    granted: true,
    by: req.auth.id,
    byName,
    at,
    note: cleanString(req.body?.note, 2000),
  }
  application.review.exam.status = 'ready'
  application.timeline.push({
    status: application.status,
    note: 'Second chance granted after a failed exam.',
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
