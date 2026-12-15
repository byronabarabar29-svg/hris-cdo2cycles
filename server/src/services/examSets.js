import mongoose from 'mongoose'
import { defaultSetKey, findSetKey, getSet, normalizeKey } from '../config/exams.js'
import { Exam } from '../models/Exam.js'
import { toQuestionSet } from '../utils/examQuestions.js'

export { normalizeKey }

/** Load a pinned exam only for a plausible ObjectId; stale ids fall back to JSON. */
async function pinnedExam(id) {
  if (!id || !mongoose.isValidObjectId(id)) return null
  return Exam.findById(id)
}

/** The published database exam for an applied position, if one exists. */
export async function findPublishedExam(position) {
  const roleKey = normalizeKey(position)
  if (!roleKey) return null
  return Exam.findOne({ roleKey, status: 'published' }).sort({ version: -1 })
}

/** Find the one reusable published General or IQ exam. */
export async function findPublishedExamByKind(kind) {
  if (!['general', 'iq'].includes(kind)) return null
  return Exam.findOne({ kind, status: 'published' }).sort({ version: -1 })
}

/** Resolve all three required published exam definitions for an application. */
export async function resolveExamPipelineForApplication(application) {
  const [general, iq, role] = await Promise.all([
    findPublishedExamByKind('general'),
    findPublishedExamByKind('iq'),
    findPublishedExam(application.position),
  ])
  return {
    general,
    iq,
    role,
    missing: [
      !general ? 'General' : null,
      !iq ? 'IQ' : null,
      !role ? 'Role-based' : null,
    ].filter(Boolean),
  }
}

/** Resolve the exact question set pinned to an application or an attempt. */
export async function setForApplication(application) {
  const state = application.review?.exam || {}
  if (state.exam) {
    const exam = await pinnedExam(state.exam)
    if (exam) return toQuestionSet(exam)
  }

  // Legacy applications use the server-owned JSON sets.
  const allowed = Boolean(state.status) && state.status !== 'locked'
  const setKey = state.setKey || (allowed ? findSetKey(application.position) : '')
  if (!setKey) return null
  return getSet(setKey, state.setVersion)
}

export async function setForAttempt(attempt) {
  if (attempt.exam) {
    const exam = await pinnedExam(attempt.exam)
    if (exam) return toQuestionSet(exam)
  }
  return getSet(attempt.setKey, attempt.setVersion)
}
