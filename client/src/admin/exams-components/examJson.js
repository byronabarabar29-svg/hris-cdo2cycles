const MAX_QUESTIONS = 50
const MAX_TITLE_LENGTH = 160
const MAX_PROMPT_LENGTH = 2000
const MAX_OPTION_LENGTH = 500
const MAX_FILE_SIZE = 2 * 1024 * 1024

let generatedId = 0

const cleanText = (value) =>
  typeof value === 'string' ? value.trim() : ''

const generatedQuestionId = () => `imported-${Date.now()}-${(generatedId += 1)}`

const answerIndex = (value, questionNumber) => {
  if (typeof value === 'number' && Number.isInteger(value)) {
    if (value >= 0 && value <= 3) return value
  }
  if (typeof value === 'string') {
    const letter = value.trim().toUpperCase()
    if (/^[A-D]$/.test(letter)) return letter.charCodeAt(0) - 65
  }
  throw new Error(`Question ${questionNumber} answer must be an integer 0-3 or A-D.`)
}

export function parseExamJson(text) {
  if (typeof text !== 'string') throw new Error('Choose a JSON file containing exam content.')
  if (text.length > MAX_FILE_SIZE) throw new Error('The JSON file is too large. Use a file smaller than 2 MB.')

  let parsed
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('Invalid JSON. Check commas, quotes, and brackets, then try again.')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('The JSON root must be an object, not an array.')
  }
  if (!Array.isArray(parsed.questions)) {
    throw new Error('The JSON must contain a questions array.')
  }
  if (parsed.questions.length < 1 || parsed.questions.length > MAX_QUESTIONS) {
    throw new Error(`Questions must contain 1-${MAX_QUESTIONS} items.`)
  }

  const seenIds = new Set()
  const questions = parsed.questions.map((rawQuestion, index) => {
    const questionNumber = index + 1
    if (!rawQuestion || typeof rawQuestion !== 'object' || Array.isArray(rawQuestion)) {
      throw new Error(`Question ${questionNumber} must be an object.`)
    }

    const prompt = cleanText(rawQuestion.prompt)
    if (!prompt) throw new Error(`Question ${questionNumber} needs a prompt.`)
    if (prompt.length > MAX_PROMPT_LENGTH) {
      throw new Error(`Question ${questionNumber} prompt is longer than ${MAX_PROMPT_LENGTH} characters.`)
    }
    if (!Array.isArray(rawQuestion.options) || rawQuestion.options.length !== 4) {
      throw new Error(`Question ${questionNumber} needs exactly 4 options.`)
    }

    const options = rawQuestion.options.map((option, optionIndex) => {
      const textOption = cleanText(option)
      if (!textOption) {
        throw new Error(`Question ${questionNumber} needs text for option ${optionIndex + 1}.`)
      }
      if (textOption.length > MAX_OPTION_LENGTH) {
        throw new Error(`Question ${questionNumber} option ${optionIndex + 1} is longer than ${MAX_OPTION_LENGTH} characters.`)
      }
      return textOption
    })

    let id = cleanText(rawQuestion.id)
    if (!id || seenIds.has(id)) id = generatedQuestionId()
    id = id.slice(0, 80)
    seenIds.add(id)

    return {
      id,
      prompt,
      options,
      answer: answerIndex(rawQuestion.answer, questionNumber),
    }
  })

  const metadata = {}
  if (Object.hasOwn(parsed, 'title')) {
    const title = cleanText(parsed.title)
    if (!title) throw new Error('The exam title cannot be empty.')
    if (title.length > MAX_TITLE_LENGTH) {
      throw new Error(`The exam title is longer than ${MAX_TITLE_LENGTH} characters.`)
    }
    metadata.title = title
  }
  if (Object.hasOwn(parsed, 'passingPercent')) {
    const passingPercent = Number(parsed.passingPercent)
    if (!Number.isInteger(passingPercent) || passingPercent < 1 || passingPercent > 100) {
      throw new Error('passingPercent must be a whole number from 1 to 100.')
    }
    metadata.passingPercent = passingPercent
  }
  if (Object.hasOwn(parsed, 'durationMinutes')) {
    const durationMinutes = Number(parsed.durationMinutes)
    if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 600) {
      throw new Error('durationMinutes must be a whole number from 1 to 600.')
    }
    metadata.durationMinutes = durationMinutes
  }

  return { ...metadata, questions }
}

export function toExamJson(form) {
  return {
    title: cleanText(form.title),
    passingPercent: Number(form.passingPercent),
    durationMinutes: Number(form.durationMinutes),
    questions: form.questions.map((question) => ({
      id: cleanText(question.id) || generatedQuestionId(),
      prompt: cleanText(question.prompt),
      options: question.options.map(cleanText),
      answer: Number(question.answer),
    })),
  }
}

export function downloadExamJson(form, suggestedName = 'exam') {
  const json = JSON.stringify(toExamJson(form), null, 2)
  const blob = new Blob([`${json}\n`], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const safeName = (cleanText(suggestedName) || 'exam')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  link.href = url
  link.download = `${safeName || 'exam'}-exam.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
