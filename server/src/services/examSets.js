import mongoose from 'mongoose'
import { defaultSetKey, findSetKey, getSet } from '../config/exams.js'
import { Exam, normalizeExamRoleKey } from '../models/Exam.js'
import { toQuestionSet } from '../utils/examQuestions.js'

export const normalizeKey = normalizeExamRoleKey

/** Load a pinned exam only for a plausible ObjectId; stale ids fall back to JSON. */
async function pinnedExam(id) {
  if (!id || !mongoose.isValidObjectId(id)) return null
  return Exam.findById(id)
}

function lineFilterForKind(kind) {
  if (kind === 'general') return { $or: [{ type: 'general' }, { kind: 'general' }, { roleKey: '__general__' }] }
  if (kind === 'iq') return { $or: [{ type: 'iq' }, { kind: 'iq' }, { roleKey: '__iq__' }] }
  return null
}

async function resolvePublishedForLine(lineFilter) {
  const active = await Exam.findOne({ ...lineFilter, status: 'published', isActive: true }).sort({ version: -1, updatedAt: -1 })
  if (active) return active

  // Backward compatibility: legacy published exams predate "active version" selection.
  // If none is marked active, promote the latest published one once so existing behavior
  // is preserved without making future publishes auto-active.
  const latest = await Exam.findOne({ ...lineFilter, status: 'published' }).sort({ version: -1, updatedAt: -1 })
  if (!latest) return null
  const alreadyActive = await Exam.exists({ ...lineFilter, status: 'published', isActive: true })
  if (!alreadyActive) {
    latest.isActive = true
    await latest.save()
  }
  return latest
}

/** The published database exam for an applied position, if one exists. */
export async function findPublishedExam(position) {
  const roleKey = normalizeExamRoleKey(position)
  if (!roleKey) return null
  return resolvePublishedForLine({
    $or: [{ type: 'role', roleKey }, { kind: 'role', roleKey }, { type: 'role', role: String(position || '').trim() }],
  })
}

/** Find the one reusable published General or IQ exam. */
export async function findPublishedExamByKind(kind) {
  if (!['general', 'iq'].includes(kind)) return null
  return resolvePublishedForLine(lineFilterForKind(kind))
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
