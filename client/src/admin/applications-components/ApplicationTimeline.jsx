import React from 'react'
import { IoIosCheckmarkCircle } from 'react-icons/io'

/* Shared progress UI; status comes from the API and is updated by HR pages. */
export const applicationStages = ['New', 'In review', 'Interview', 'Offer', 'Hired']

const badgeByStatus = {
  New: 'status--info',
  'In review': 'status--warning',
  Interview: 'status--info',
  Offer: 'status--success',
  Hired: 'status--success',
  Rejected: 'status--danger',
}

export const badgeForStatus = (status) => badgeByStatus[status] ?? ''

export const ApplicationTimeline = ({ status }) => {
  const currentIndex = applicationStages.indexOf(status)

  return (
    <div aria-label="Application progress">
      <div className="relative">
        <span
          aria-hidden="true"
          className="absolute left-[10%] right-[10%] top-4 h-px bg-(--border)"
        />
        <ol className="relative flex gap-(--space-8)">
          {applicationStages.map((stage, index) => {
            const done = currentIndex >= 0 && index < currentIndex
            const current = stage === status

            return (
              <li
                key={stage}
                aria-current={current ? 'step' : undefined}
                className="flex flex-1 min-w-[76px] flex-col items-center gap-1 text-center"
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
      </div>
      {status === 'Rejected' && (
        <p className="mt-(--space-8) text-xs text-(--danger)">
          This application was rejected.
        </p>
      )}
    </div>
  )
}
