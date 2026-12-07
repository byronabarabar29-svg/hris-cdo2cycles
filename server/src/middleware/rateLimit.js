import rateLimit from 'express-rate-limit'

/**
 * Shared, opt-in request limiters. Import only the one a route needs; never
 * mount these globally or health checks and ordinary reads get throttled.
 *
 * Limits are per client IP. If the API sits behind a reverse proxy, configure
 * `app.set('trust proxy', ...)` in server.js so clients do not share a bucket.
 */
function limiter({ windowMs, limit, message }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message },
  })
}

/** Credential checks and applicant sign-up. */
export const signInLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Too many sign-in attempts. Try again in a few minutes.',
})

/** Invite and email-confirm links are bearer tokens: limit guessing. */
export const tokenLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: 'Too many attempts. Try again in a few minutes.',
})

/** Endpoints that re-check a password or send staff email. */
export const sensitiveLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: 'Too many attempts. Try again in a few minutes.',
})

/** Guests can submit an application and upload personal documents. */
export const applicationLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Too many applications submitted. Please try again later.',
})

/** A type-ahead box fires often; this still stops scripted scraping. */
export const searchLimiter = limiter({
  windowMs: 60 * 1000,
  limit: 120,
  message: 'Too many searches. Wait a moment and try again.',
})

/** The notification bell polls about once a minute per open tab. */
export const pollLimiter = limiter({
  windowMs: 60 * 1000,
  limit: 60,
  message: 'Too many requests. Please wait a moment.',
})

/** AI question generation is slow and costs money; keep it deliberate. */
export const aiLimiter = limiter({
  windowMs: 60 * 1000,
  limit: 5,
  message: 'Too many AI generation requests. Wait a minute and try again.',
})
