export const cleanString = (value, max = 2000) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

export function pagination(query, { defaultLimit = 50, maxLimit = 100 } = {}) {
  const parsedPage = Number.parseInt(cleanString(query?.page, 12), 10)
  const parsedLimit = Number.parseInt(cleanString(query?.limit, 12), 10)
  const page = Math.min(10_000, Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1)
  const limit = Math.min(maxLimit, Number.isInteger(parsedLimit) && parsedLimit > 0 ? parsedLimit : defaultLimit)
  return { page, limit, skip: (page - 1) * limit }
}

export const lowerEmail = (value) => cleanString(value, 254).toLowerCase()

export const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

export const pick = (source, fields) =>
  Object.fromEntries(fields.filter((field) => source[field] !== undefined).map((field) => [field, source[field]]))
