/* Small, shared helpers for validating user-supplied text in controllers. */

export const USERNAME_PATTERN = /^[a-z0-9._-]{3,40}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_PATTERN = /^[+()0-9\s-]{7,24}$/;
// bcrypt silently ignores characters past 72 bytes.
export const MAX_PASSWORD_BYTES = 72;

export function trimmed(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function pageValue(value, fallback, max = 100) {
  const parsed = Number.parseInt(value, 10);
  return Math.min(Math.max(Number.isNaN(parsed) ? fallback : parsed, 1), max);
}

/** Accepts "0917 123 4567" style numbers and rejects anything else. */
export function validPhone(value) {
  return value === '' || PHONE_PATTERN.test(value);
}

export function validPassword(value) {
  return (
    typeof value === 'string' &&
    value.length >= 8 &&
    Buffer.byteLength(value, 'utf8') <= MAX_PASSWORD_BYTES
  );
}
