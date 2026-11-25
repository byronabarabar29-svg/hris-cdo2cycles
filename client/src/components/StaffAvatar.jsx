// Default staff avatar until photo upload exists. Drawn inline so it uses the
// theme tokens instead of hard-coded colors. `variant` is "male" or "female".
const SIZES = { sm: 'w-10 h-10', md: 'w-16 h-16', lg: 'w-24 h-24' }

export const StaffAvatar = ({ variant = 'male', size = 'md', label = '' }) => (
  <svg
    viewBox="0 0 64 64"
    className={`${SIZES[size] || SIZES.md} shrink-0 rounded-full`}
    role={label ? 'img' : undefined}
    aria-label={label || undefined}
    aria-hidden={label ? undefined : 'true'}
    focusable="false"
  >
    <circle cx="32" cy="32" r="32" fill="var(--info-bg)" />
    {variant === 'female' ? (
      <>
        {/* longer hair behind the head */}
        <path d="M17 34c0-12 6-20 15-20s15 8 15 20v8H17z" fill="var(--brand-deep)" />
        <circle cx="32" cy="27" r="11" fill="var(--brand-soft)" />
        <path d="M21 25c2-7 7-10 11-10s9 3 11 10c-5-1-9-3-11-6-2 3-6 5-11 6z" fill="var(--brand-deep)" />
      </>
    ) : (
      <>
        <circle cx="32" cy="27" r="11" fill="var(--brand-soft)" />
        <path d="M21 25c0-7 5-11 11-11s11 4 11 11c-4-3-7-4-11-4s-7 1-11 4z" fill="var(--brand-deep)" />
      </>
    )}
    <path d="M12 58c2-10 10-16 20-16s18 6 20 16a32 32 0 0 1-40 0z" fill="var(--brand)" />
  </svg>
)
