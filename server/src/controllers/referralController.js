import { Referral } from '../models/Referral.js'
import { ApiError } from '../middleware/error.js'
import { cleanString, isValidEmail, lowerEmail } from '../utils/input.js'

const PHONE_PATTERN = /^\+?\d[\d\s()-]{6,23}$/
const ONE_DAY_MS = 86_400_000
const MAX_REFERRALS_PER_DAY = 10

export async function createReferral(req, res) {
  const body = req.body || {}
  const personName = cleanString(body.personName, 80)
  const personEmail = lowerEmail(body.personEmail)
  const personPhone = cleanString(body.personPhone, 24)
  const position = cleanString(body.position, 120)
  const note = cleanString(body.note, 1000)

  if (!personName) throw new ApiError(400, 'Enter their full name.')
  if (!isValidEmail(personEmail)) throw new ApiError(400, 'Enter a valid email address for them.')
  if (personPhone && !PHONE_PATTERN.test(personPhone)) {
    throw new ApiError(400, 'Enter a valid mobile number, like 0917 123 4567.')
  }
  if (body.consent !== true) {
    throw new ApiError(400, 'Confirm you have their permission to share these details.')
  }

  const since = new Date(Date.now() - ONE_DAY_MS)
  const [recent, dailyCount] = await Promise.all([
    Referral.findOne({ referredBy: req.auth.id, personEmail, createdAt: { $gte: since } }).lean(),
    Referral.countDocuments({ referredBy: req.auth.id, createdAt: { $gte: since } }),
  ])
  if (recent) throw new ApiError(409, 'You already referred this person in the last 24 hours.')
  if (dailyCount >= MAX_REFERRALS_PER_DAY) {
    throw new ApiError(429, 'You have sent enough referrals for now. Please try again tomorrow.')
  }

  const referral = await Referral.create({
    referredBy: req.auth.id,
    personName,
    personEmail,
    personPhone,
    position,
    note,
    consentGivenAt: new Date(),
  })

  res.status(201).json(referral.toJSON())
}
