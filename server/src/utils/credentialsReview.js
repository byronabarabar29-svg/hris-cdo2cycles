// HR's checklist before an applicant can take the exam. Government IDs are
// deliberately excluded: they are sensitive personal data and are only needed
// after hiring, not at this review stage.
import { cleanString } from './input.js'

const ROLE_RULES = [
  {
    match: /mechanic|technician|service crew/i,
    keywords: ['mechanic', 'motorcycle', 'engine', 'service', 'repair', 'diagnostic', 'maintenance'],
    example: 'motorcycle service or engine repair',
  },
  {
    match: /parts|inventory|warehouse/i,
    keywords: ['parts', 'inventory', 'stock', 'warehouse', 'supply', 'clerk'],
    example: 'parts inventory or stock handling',
  },
  {
    match: /sales|consultant/i,
    keywords: ['sales', 'customer', 'retail', 'consultant', 'negotiation', 'client'],
    example: 'sales or customer service',
  },
  {
    match: /cashier|billing/i,
    keywords: ['cashier', 'cash', 'pos', 'billing', 'payment', 'receipt'],
    example: 'cashier or payment handling',
  },
  {
    match: /loan|credit|finance/i,
    keywords: ['loan', 'credit', 'finance', 'processing', 'collections', 'bank'],
    example: 'loan or credit processing',
  },
  {
    match: /admin|coordinator|clerk/i,
    keywords: ['admin', 'office', 'coordinator', 'clerk', 'records', 'documentation'],
    example: 'office administration',
  },
  {
    match: /marketing|social media/i,
    keywords: ['marketing', 'social media', 'advertising', 'content', 'campaign'],
    example: 'marketing or content creation',
  },
]

const ruleFor = (position) =>
  ROLE_RULES.find((rule) => rule.match.test(String(position || ''))) || {
    keywords: [],
    example: 'a related skill or work experience',
  }

/**
 * Returns plain-language labels for details HR still needs. Empty means the
 * credentials are sufficient to unlock the exam.
 */
export function missingCredentialDetails(user, application) {
  const credentials = user?.credentials || {}
  const missing = []

  if (!credentials.birthday) missing.push('birthday')
  if (!cleanString(credentials.address, 300)) missing.push('address')
  if (!cleanString(user?.phone || application?.phone, 24)) missing.push('mobile number')

  const experienceText = (credentials.experiences || [])
    .flatMap((item) => [item?.company, item?.role, item?.details])
    .filter(Boolean)
    .join(' ')
  const skillText = (credentials.skills || []).filter(Boolean).join(' ')
  const evidence = `${experienceText} ${skillText}`.toLowerCase()
  const rule = ruleFor(application?.position || user?.position)
  const relevant = rule.keywords.length
    ? rule.keywords.some((keyword) => evidence.includes(keyword))
    : Boolean(evidence.trim())

  if (!relevant) missing.push(rule.example)

  return missing
}
