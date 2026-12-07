import { randomUUID } from 'node:crypto'
import {
  EXAM_MAX_QUESTIONS,
  EXAM_OPTION_COUNT,
} from '../models/Exam.js'
import { ApiError } from '../middleware/error.js'

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F']

/**
 * Normalize and validate a list of multiple-choice questions from the admin
 * builder or the AI generator. Drafts may be incomplete (0 to 50 questions),
 * but every question that is present must be complete.
 */
export function normalizeQuestions(value) {
  if (!Array.isArray(value)) throw new ApiError(400, 'Questions must be a list.')
  if (value.length > EXAM_MAX_QUESTIONS) {
    throw new ApiError(400, `An exam can have at most ${EXAM_MAX_QUESTIONS} questions.`)
  }

  const seen = new Set()
  return value.map((item, index) => {
    const prompt = typeof item?.prompt === 'string' ? item.prompt.trim() : ''
    if (!prompt) throw new ApiError(400, `Question ${index + 1} needs a prompt.`)

    const options = Array.isArray(item?.options)
      ? item.options.map((option) => (typeof option === 'string' ? option.trim() : ''))
      : []
    if (options.length !== EXAM_OPTION_COUNT || options.some((option) => !option)) {
      throw new ApiError(400, `Question ${index + 1} needs ${EXAM_OPTION_COUNT} options.`)
    }
    if (options.some((option) => option.length > 500)) {
      throw new ApiError(400, `Question ${index + 1} has an option that is too long.`)
    }

    const answer = Number(item?.answer)
    if (!Number.isInteger(answer) || answer < 0 || answer >= EXAM_OPTION_COUNT) {
      throw new ApiError(400, `Question ${index + 1} needs a correct answer.`)
    }

    const id = typeof item?.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 80) : randomUUID()
    if (seen.has(id)) throw new ApiError(400, `Question ${index + 1} reuses an id.`)
    seen.add(id)

    return { id, prompt: prompt.slice(0, 2000), options, answer }
  })
}

/** Reason a draft cannot be published yet, or an empty string when it can. */
export function publishProblem(questions) {
  if (!Array.isArray(questions) || questions.length !== EXAM_MAX_QUESTIONS) {
    const count = Array.isArray(questions) ? questions.length : 0
    return `Add all ${EXAM_MAX_QUESTIONS} questions before publishing (${count} of ${EXAM_MAX_QUESTIONS}).`
  }
  return ''
}

/** Normalize a question list into the shape the applicant review expects. */
export function toQuestionSet(exam) {
  return {
    title: exam.title,
    roleKey: exam.roleKey,
    roleLabel: exam.roleLabel,
    passingPercent: exam.passingPercent,
    durationMinutes: exam.durationMinutes,
    questions: exam.questions.map((question) => ({
      id: question.id,
      prompt: question.prompt,
      options: question.options,
      answer: question.answer,
    })),
    setKey: exam.roleKey,
    version: String(exam.version),
    examId: String(exam._id),
  }
}

export function optionLetter(index) {
  return OPTION_LETTERS[index] || ''
}
