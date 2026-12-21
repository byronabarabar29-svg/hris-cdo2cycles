import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { QUESTION_COUNT } from './exams.js'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../')

const FILES = {
  general: path.join(rootDir, 'genEx.json'),
  iq: path.join(rootDir, 'iQExam.json'),
  service_mechanic: path.join(rootDir, 'servMechEx.json'),
}

const META = {
  general: { key: 'general', title: 'General Exam', roleKey: '__general__', roleLabel: 'General' },
  iq: { key: 'iq', title: 'IQ Exam', roleKey: '__iq__', roleLabel: 'IQ' },
  service_mechanic: {
    key: 'role',
    title: 'Service Mechanic Exam',
    roleKey: 'service_mechanic',
    roleLabel: 'Service Mechanic',
  },
}

let cache = null

function normalizeQuestion(question, index, prefix) {
  const prompt = typeof question?.prompt === 'string' ? question.prompt.trim() : ''
  const options = Array.isArray(question?.options)
    ? question.options.map((option) => String(option ?? '').trim())
    : []
  const answer = Number(question?.answer)
  if (!prompt) throw new Error(`${prefix} question ${index + 1} is missing a prompt.`)
  if (options.length < 2 || options.length > 6 || options.some((option) => !option)) {
    throw new Error(`${prefix} question ${index + 1} must have 2-6 non-empty options.`)
  }
  if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) {
    throw new Error(`${prefix} question ${index + 1} has an invalid answer.`)
  }
  const id = typeof question?.id === 'string' && question.id.trim()
    ? question.id.trim().slice(0, 80)
    : `${prefix}-${String(index + 1).padStart(3, '0')}`
  return { id, prompt, options, answer }
}

function loadOne(kind) {
  const file = FILES[kind]
  if (!fs.existsSync(file)) return null
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  const meta = META[kind]
  const questionsRaw = Array.isArray(raw?.questions) ? raw.questions : []
  if (questionsRaw.length !== QUESTION_COUNT) {
    throw new Error(`${path.basename(file)} must contain exactly ${QUESTION_COUNT} questions.`)
  }
  const passingPercent = Number(raw?.passingPercent)
  const durationMinutes = Number(raw?.durationMinutes)
  return {
    ...meta,
    title: typeof raw?.title === 'string' && raw.title.trim() ? raw.title.trim() : meta.title,
    passingPercent: Number.isFinite(passingPercent) && passingPercent >= 1 && passingPercent <= 100 ? passingPercent : 60,
    durationMinutes: Number.isFinite(durationMinutes) && durationMinutes > 0 ? durationMinutes : 60,
    version: 'file',
    setVersion: 'file',
    setKey: meta.roleKey,
    examId: null,
    questions: questionsRaw.map((q, i) => normalizeQuestion(q, i, kind === 'service_mechanic' ? 'sm' : kind)),
  }
}

function loadAll() {
  if (cache) return cache
  cache = {
    general: loadOne('general'),
    iq: loadOne('iq'),
    service_mechanic: loadOne('service_mechanic'),
  }
  return cache
}

export function rootGeneralSet() {
  return loadAll().general
}

export function rootIqSet() {
  return loadAll().iq
}

export function rootRoleSetForPosition(position) {
  const normalized = String(position || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  if (normalized === 'service_mechanic') return loadAll().service_mechanic
  return null
}

export function rootSetByKey(setKey) {
  const key = String(setKey || '').trim().toLowerCase()
  if (key === '__general__' || key === 'general') return rootGeneralSet()
  if (key === '__iq__' || key === 'iq') return rootIqSet()
  if (key === 'service_mechanic') return loadAll().service_mechanic
  return null
}

export function hasRootGeneral() {
  return Boolean(rootGeneralSet())
}

export function hasRootIq() {
  return Boolean(rootIqSet())
}

export function hasRootRoleForPosition(position) {
  return Boolean(rootRoleSetForPosition(position))
}
