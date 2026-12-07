import { env } from '../config/env.js'
import { ApiError } from '../middleware/error.js'
import { normalizeQuestions } from '../utils/examQuestions.js'

/** Safe status for the browser: never expose the API key. */
export const aiStatus = () => ({
  configured: Boolean(env.ai.apiKey),
  provider: env.ai.provider,
  model: env.ai.model,
})

const MAX_QUESTIONS = 50
const MAX_FOCUS_LENGTH = 300
const MAX_DIFFICULTY_LENGTH = 40

/**
 * Generate draft multiple-choice questions with an OpenAI-compatible chat
 * endpoint. The result is always validated and returned as a draft only; HR
 * must review and publish it.
 */
export async function generateQuestions({ roleLabel, count, difficulty, focus }) {
  if (!env.ai.apiKey) {
    throw new ApiError(
      503,
      'AI generation is not configured. Add AI_API_KEY to the server environment to enable it.'
    )
  }

  const total = Math.min(Math.max(Number(count) || MAX_QUESTIONS, 1), MAX_QUESTIONS)
  const role = String(roleLabel || '').trim().slice(0, 120)
  if (!role) throw new ApiError(400, 'Choose a role before generating questions.')

  const level = String(difficulty || 'standard').trim().slice(0, MAX_DIFFICULTY_LENGTH)
  const topic = String(focus || '').trim().slice(0, MAX_FOCUS_LENGTH)

  const system =
    'You write fair, job-related multiple-choice exam questions for a Yamaha motorcycle ' +
    'dealership in Cagayan de Oro, Philippines. Questions must be answerable from general ' +
    'knowledge of the role, safe workplace practice, customer service, and basic motorcycle ' +
    'dealership operations. Avoid trick questions, opinions, and personal data. Return only ' +
    'JSON with this shape: {"questions":[{"prompt":"...","options":["A","B","C","D"],"answerIndex":0}]}. ' +
    'Every question needs exactly four distinct options and one correct answerIndex from 0 to 3.'

  const user = [
    `Role: ${role}`,
    `Write ${total} questions.`,
    `Difficulty: ${level}.`,
    topic ? `Focus areas: ${topic}.` : 'Cover a balanced mix of the role duties.',
  ].join('\n')

  let response
  try {
    response = await fetch(`${env.ai.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.ai.apiKey}`,
      },
      body: JSON.stringify({
        model: env.ai.model,
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(60_000),
    })
  } catch {
    throw new ApiError(502, 'The AI service could not be reached. Check the server settings and try again.')
  }

  if (!response.ok) {
    throw new ApiError(502, 'The AI service rejected the request. Check the server settings and try again.')
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new ApiError(502, 'The AI returned an unreadable response. Try again.')
  }

  const content = payload?.choices?.[0]?.message?.content
  let parsed
  try {
    parsed = typeof content === 'string' ? JSON.parse(content) : content
  } catch {
    throw new ApiError(502, 'The AI returned an unreadable response. Try again.')
  }

  const rawQuestions = Array.isArray(parsed?.questions) ? parsed.questions : []
  if (!rawQuestions.length) {
    throw new ApiError(502, 'The AI did not return any questions. Try again.')
  }

  const questions = rawQuestions.slice(0, total).map((question) => ({
    prompt: question?.prompt,
    options: question?.options,
    answer: Number(question?.answerIndex ?? question?.answer),
  }))

  return normalizeQuestions(questions)
}
