// Company email addresses are reserved for staff (Sudo / RST Admin / RST Staff).
// Applicants and other non-staff accounts may not use them.
//
// LONG_TERMS match anywhere in the address after removing dots, dashes,
// underscores and plus signs ("multi-bikes", "ride.fund" still match).
// SHORT_CODES are easy to hit by accident ("rfsmith"), so they only match as a
// whole word of the address (split on . _ - + @ and digits).
//
// TODO: add the exact department and branch names.
const LONG_TERMS = [
  'cdo2cycles',
  'multibikes',
  'multibikescorporation',
  'ridefund',
  'ridefundfinancing',
]

const SHORT_CODES = ['mbc', 'c2c', 'rfs']

// Department and branch names, lowercase, matched as whole words
// (e.g. 'accounting' blocks "accounting.cdo@gmail.com"). Fill these in.
const DEPARTMENTS = []
const BRANCHES = []

const normalize = (value) => String(value || '').toLowerCase().trim()

export function isReservedEmail(email) {
  const value = normalize(email)
  if (!value) return false

  const squashed = value.replace(/[._+\-\s]/g, '')
  if (LONG_TERMS.some((term) => squashed.includes(term))) return true

  // Split with and without digits so both "c2c" and "mbc2024" are caught.
  const words = [
    ...value.split(/[._+\-@]+/),
    ...value.split(/[._+\-@\d]+/),
  ].filter(Boolean)
  const wholeWords = [...SHORT_CODES, ...DEPARTMENTS, ...BRANCHES]
  return words.some((word) => wholeWords.includes(word))
}

export const RESERVED_EMAIL_MESSAGE =
  'This email is reserved for company staff. Please use a personal email.'
