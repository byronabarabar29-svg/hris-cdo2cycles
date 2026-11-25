// Label above the input, optional hint, and an error linked with aria-describedby
// (DESIGN.md §4 Form fields). Pass the input/select as the child render prop.
export const inputClass =
  'w-full min-h-11 px-3 py-2 text-base bg-(--surface) text-(--ink) border border-(--field-border) rounded-(--radius-sm) outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed'

export const FormField = ({ id, label, hint, error, children }) => {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold text-(--ink)">
        {label}
      </label>
      {children({
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? 'true' : undefined,
        className: `${inputClass} ${error ? 'border-2 border-(--danger)' : ''}`,
      })}
      {hint && (
        <p id={hintId} className="text-sm text-(--muted)">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-(--danger)">
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      )}
    </div>
  )
}

/** Inline banner for errors that need action (DESIGN.md: not a toast). */
export const ErrorBanner = ({ message }) =>
  message ? (
    <p
      role="alert"
      className="text-sm text-(--danger) bg-(--danger-bg) border border-(--danger) rounded-(--radius-sm) px-4 py-3"
    >
      {message}
    </p>
  ) : null
