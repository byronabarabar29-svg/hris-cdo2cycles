import React from 'react'
import { IoIosCheckmarkCircle } from 'react-icons/io'

/* Shared progress UI; status comes from the API and is updated by HR pages. */
export const applicationStages = [
  'New',
  'In review',
  'Interview',
  'Background checking',
  'Requirements',
  'Offer',
  'Hired',
]

const badgeByStatus = {
  New: 'status--info',
  'In review': 'status--warning',
  Interview: 'status--info',
  'Background checking': 'status--warning',
  Requirements: 'status--warning',
  Offer: 'status--success',
  Hired: 'status--success',
  Rejected: 'status--danger',
}

export const badgeForStatus = (status) => badgeByStatus[status] ?? ''

/** The stage after `status`, or null at the end of the pipeline. */
export const nextApplicationStage = (status) => {
  const index = applicationStages.indexOf(status)
  return index >= 0 && index < applicationStages.length - 1
    ? applicationStages[index + 1]
    : null
}

export const ApplicationTimeline = ({ status }) => {
  const currentIndex = applicationStages.indexOf(status)

  return (
    <div aria-label="Application progress">
      <ol className="grid grid-cols-3 gap-x-(--space-8) gap-y-(--space-14) sm:grid-cols-4">
        {applicationStages.map((stage, index) => {
          const done = currentIndex >= 0 && index < currentIndex
          const current = stage === status

          return (
            <li
              key={stage}
              aria-current={current ? 'step' : undefined}
              className="flex min-w-0 flex-col items-center gap-1 text-center"
            >
              <span
                className={`inline-flex items-center justify-center w-8 h-8 rounded-(--radius-pill) text-xs font-bold ${
                  done
                    ? 'bg-(--success) text-white'
                    : current
                      ? 'bg-(--brand) text-white'
                      : 'bg-(--surface-muted) text-(--muted)'
                }`}
              >
                {done || current ? (
                  <IoIosCheckmarkCircle size={18} aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              <span className="text-[10px] font-bold uppercase leading-tight text-(--muted)">
                {stage}
              </span>
            </li>
          )
        })}
      </ol>
      {status === 'Rejected' && (
        <p className="mt-(--space-8) text-xs text-(--danger)">
          This application was rejected.
        </p>
      )}
    </div>
  )
}
