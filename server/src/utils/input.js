export const cleanString = (value, max = 2000) =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

export const lowerEmail = (value) => cleanString(value, 254).toLowerCase()

export const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

export const pick = (source, fields) =>
  Object.fromEntries(fields.filter((field) => source[field] !== undefined).map((field) => [field, source[field]]))
