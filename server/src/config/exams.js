// Server-only exam question sets. The JSON is never imported by the client, so
// correct answers cannot reach the applicant bundle. Keep old versions in the
// JSON: attempts store the version they started with so HR can review them
// even after new questions are published.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const QUESTION_COUNT = 50

const filePath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../data/exams.json'
)

export const normalizeKey = (value = '') =>
  String(value).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

function load() {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  const versionKeys = Object.keys(raw.versions || {})
  if (!versionKeys.length) throw new Error('exams.json: no versions defined.')
  if (!versionKeys.includes(String(raw.activeVersion))) {
    throw new Error('exams.json: activeVersion is not defined in versions.')
  }

  const passingPercent = Number(raw.passingPercent)
  const durationMinutes = Number(raw.durationMinutes)
  if (!Number.isInteger(passingPercent) || passingPercent < 1 || passingPercent > 100) {
    throw new Error('exams.json: passingPercent must be between 1 and 100.')
  }
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    throw new Error('exams.json: durationMinutes must be greater than zero.')
  }

  const aliases = {}
  for (const [name, target] of Object.entries(raw.roleAliases || {})) {
    const alias = normalizeKey(name)
    const setKey = normalizeKey(target)
    if (!alias || !setKey) throw new Error('exams.json: invalid role alias.')
    aliases[alias] = setKey
  }

  const defaultSetKey = normalizeKey(raw.defaultSetKey)
  if (!defaultSetKey) throw new Error('exams.json: defaultSetKey is required.')

  for (const version of versionKeys) {
    const sets = raw.versions[version]?.sets || {}
    if (!Object.keys(sets).length) throw new Error(`exams.json: version ${version} has no sets.`)
    for (const [setKey, set] of Object.entries(sets)) {
      const questions = set?.questions
      if (!Array.isArray(questions) || questions.length !== QUESTION_COUNT) {
        throw new Error(`exams.json: ${version}/${setKey} must have exactly ${QUESTION_COUNT} questions.`)
      }
      const seen = new Set()
      questions.forEach((question, index) => {
        if (!question?.id || !question?.prompt || !Array.isArray(question.options) || question.options.length < 2 || question.options.length > 6) {
          throw new Error(`exams.json: ${version}/${setKey} question ${index + 1} is invalid.`)
        }
        if (seen.has(question.id)) throw new Error(`exams.json: duplicate question id ${question.id}.`)
        seen.add(question.id)
        if (!Number.isInteger(question.answer) || question.answer < 0 || question.answer >= question.options.length) {
          throw new Error(`exams.json: ${version}/${setKey} question ${question.id} has an invalid answer.`)
        }
      })
    }
    for (const setKey of [...Object.values(aliases), defaultSetKey]) {
      if (!Object.hasOwn(sets, setKey)) {
        throw new Error(`exams.json: version ${version} is missing set ${setKey}.`)
      }
    }
  }

  return { raw, aliases, defaultSetKey, passingPercent, durationMinutes }
}

const config = load()

export const examSettings = () => ({
  version: config.raw.activeVersion,
  passingPercent: config.passingPercent,
  durationMinutes: config.durationMinutes,
})

/** Fallback set used until a role has its own questions. */
export const defaultSetKey = () => config.defaultSetKey

/** Resolve an applied position to a question set key. */
export function findSetKey(position) {
  const key = normalizeKey(position)
  if (!key) return config.defaultSetKey
  if (Object.hasOwn(config.aliases, key)) return config.aliases[key]
  const activeSets = config.raw.versions[String(config.raw.activeVersion)]?.sets || {}
  if (Object.hasOwn(activeSets, key)) return key
  return config.defaultSetKey
}

/** Get a full set (including answers) for grading or HR review. Server only. */
export function getSet(setKey, version = config.raw.activeVersion) {
  const sets = config.raw.versions[String(version)]?.sets || {}
  const set = sets[setKey]
  if (!set) return null
  return { ...set, setKey, version: String(version) }
}

/** Questions sent to the applicant; correct answers are stripped here. */
export const publicQuestions = (set) =>
  set.questions.map(({ id, prompt, options }) => ({ id, prompt, options }))

export const answerKey = (set) => set.questions.map((question) => question.answer)

/** Grade on the server. `answers` is one selected index per question, -1 when unanswered. */
export function grade(set, answers, passingPercent = config.passingPercent) {
  const key = answerKey(set)
  const score = key.reduce(
    (total, correct, index) => total + (answers[index] === correct ? 1 : 0),
    0
  )
  const total = key.length
  const percent = Number.isFinite(Number(passingPercent))
    ? Number(passingPercent)
    : config.passingPercent
  return {
    score,
    total,
    passed: score >= Math.ceil((total * percent) / 100),
  }
}
