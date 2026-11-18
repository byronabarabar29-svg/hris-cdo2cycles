import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  IoIosArrowBack,
  IoIosMail,
  IoIosPhonePortrait,
  IoIosTime,
  IoIosDocument,
  IoIosDownload,
  IoIosBusiness,
  IoIosUndo,
  IoIosCalendar,
} from 'react-icons/io'
import { applications } from '../pages/AdminApplications.jsx'
import { ApplicationTimeline, badgeForStatus } from './ApplicationTimeline'

const statuses = ['New', 'In review', 'Interview', 'Offer', 'Hired', 'Rejected']

const initialsOf = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

const resumeNameOf = (name) => `${name.toLowerCase().replace(/\s+/g, '-')}-resume.pdf`

const backLinkClass =
  'inline-flex min-h-11 items-center gap-2 text-sm font-bold text-(--brand) underline underline-offset-4 hover:text-(--brand-deep)'

const Profile = () => {
  const { id } = useParams()
  const application = applications.find((item) => String(item.id) === id)
  const [status, setStatus] = useState(application?.status ?? 'New')
  const [message, setMessage] = useState('')

  useEffect(() => {
    setStatus(application?.status ?? 'New')
    setMessage('')
  }, [id, application?.status])

  if (!application) {
    return (
      <main id="main" className="max-w-(--container-max) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
        <Link to="/admin/applications" className={backLinkClass}>
          <IoIosArrowBack aria-hidden="true" /> Back to applications
        </Link>
        <section
          aria-labelledby="application-not-found"
          className="mt-(--space-16) bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
        >
          <h1
            id="application-not-found"
            className="text-2xl font-extrabold uppercase text-(--brand)"
          >
            Application not found
          </h1>
          <p className="mt-(--space-16) text-sm text-(--ink)">
            This application is not in the sample list. Return to applications and choose an application to view.
          </p>
        </section>
      </main>
    )
  }

  const handleStatusChange = (event) => {
    const value = event.target.value
    setStatus(value)
    setMessage(`Status changed to ${value} — preview only.`)
  }

  const resetStatus = () => {
    setStatus(application.status)
    setMessage('Status change undone.')
  }

  return (
    <main id="main" className="max-w-(--container-max) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <Link to="/admin/applications" className={backLinkClass}>
        <IoIosArrowBack aria-hidden="true" /> Back to applications
      </Link>

      <header className="mt-(--space-16) mb-(--space-24) flex flex-wrap items-center justify-between gap-(--space-16)">
        <div className="flex items-start gap-(--space-16)">
          <span
            aria-hidden="true"
            className="inline-flex items-center justify-center w-16 h-16 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-xl font-extrabold text-(--info)"
          >
            {initialsOf(application.name)}
          </span>
          <div>
            <p className="text-sm text-(--muted)">Application profile</p>
            <h1 className="mt-(--space-8) text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
              {application.name}
            </h1>
            <p className="mt-(--space-8) text-sm text-(--muted)">
              Applied for {application.job}
            </p>
          </div>
        </div>
        <span className={`status ${badgeForStatus(status)}`}>{status}</span>
      </header>

      <section
        aria-labelledby="application-details-heading"
        className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
      >
        <div className="flex flex-wrap items-center justify-between gap-(--space-8) pb-(--space-16) border-b border-(--border)">
          <h2
            id="application-details-heading"
            className="text-lg font-bold uppercase text-(--ink)"
          >
            Application details
          </h2>
          <span className="text-xs text-(--muted)">Sample application · ID {application.id}</span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-(--space-24) gap-y-(--space-16) py-(--space-24)">
          <div>
            <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
              <IoIosBusiness aria-hidden="true" /> Application ID
            </dt>
            <dd className="mt-(--space-8) text-sm text-(--ink)">{application.id}</dd>
          </div>
          <div>
            <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
              <IoIosMail aria-hidden="true" /> Email
            </dt>
            <dd className="mt-(--space-8) text-sm text-(--ink) break-all">{application.email}</dd>
          </div>
          <div>
            <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
              <IoIosPhonePortrait aria-hidden="true" /> Mobile
            </dt>
            <dd className="mt-(--space-8) text-sm text-(--ink)">{application.mobile}</dd>
          </div>
          <div>
            <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
              <IoIosBusiness aria-hidden="true" /> Job
            </dt>
            <dd className="mt-(--space-8) text-sm text-(--ink)">{application.job}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
              <IoIosTime aria-hidden="true" /> Received
            </dt>
            <dd className="mt-(--space-8) text-sm text-(--ink)">{application.received}</dd>
          </div>
        </dl>

        <div className="border-t border-(--border) pt-(--space-24)">
          <h2 className="text-sm font-bold uppercase text-(--muted)">Applicant note</h2>
          <p className="mt-(--space-8) text-sm leading-relaxed text-(--ink) border-l-4 border-(--info) bg-(--info-bg) px-(--space-16) py-(--space-14) rounded-r-(--radius-sm)">
            {application.note}
          </p>
        </div>
      </section>

      <section
        aria-labelledby="application-progress-heading"
        className="mt-(--space-16) bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
      >
        <h2
          id="application-progress-heading"
          className="text-lg font-bold uppercase text-(--ink)"
        >
          Progress
        </h2>
        <div className="mt-(--space-24)">
          <ApplicationTimeline status={status} />
        </div>
      </section>

      <section
        aria-labelledby="application-actions-heading"
        className="mt-(--space-16) bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
      >
        <h2
          id="application-actions-heading"
          className="text-lg font-bold uppercase text-(--ink)"
        >
          Manage application
        </h2>

        <div className="mt-(--space-24) grid grid-cols-1 sm:grid-cols-2 gap-(--space-24)">
          <div>
            <label
              htmlFor="profile-status"
              className="block text-xs font-bold uppercase text-(--muted) mb-(--space-8)"
            >
              Change status
            </label>
            <select
              id="profile-status"
              value={status}
              onChange={handleStatusChange}
              className="w-full min-h-11 px-(--space-14) text-sm border border-(--field-border) rounded-(--radius-sm) bg-(--surface) text-(--ink) outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
            >
              {statuses.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            {message && (
              <div
                role="status"
                className="mt-(--space-8) flex flex-wrap items-center justify-between gap-(--space-8) text-xs text-(--muted)"
              >
                <span>{message}</span>
                {status !== application.status && (
                  <button
                    type="button"
                    onClick={resetStatus}
                    className="inline-flex min-h-11 items-center gap-1 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
                  >
                    <IoIosUndo aria-hidden="true" /> Undo
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-bold uppercase text-(--muted) mb-(--space-8)">
              Documents
            </p>
            <div className="flex items-center gap-(--space-14) rounded-(--radius-sm) border border-(--border) p-(--space-14)">
              <IoIosDocument size={24} className="text-(--brand) shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-(--ink)">
                  {resumeNameOf(application.name)}
                </p>
                <p className="text-xs text-(--muted)">PDF · 128 KB · sample file</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMessage('Preview only — no résumé was downloaded.')}
              className="mt-(--space-14) inline-flex min-h-11 items-center gap-2 px-(--space-16) rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep)"
            >
              <IoIosDownload aria-hidden="true" /> Download résumé
            </button>
          </div>
        </div>

        <p className="mt-(--space-24) text-xs text-(--muted)">
          Preview only — status changes are not saved and no files are downloaded.
        </p>
      </section>

      <div className="mt-(--space-24) flex flex-wrap items-center justify-between gap-(--space-16)">
        <Link to="/admin/applications" className={backLinkClass}>
          <IoIosArrowBack aria-hidden="true" /> Back to applications
        </Link>
        <button
          type="button"
          onClick={() => setMessage('Preview only — no interview was scheduled.')}
          className="inline-flex min-h-11 items-center gap-2 px-(--space-16) rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase text-(--brand) hover:bg-(--info-bg)"
        >
          <IoIosCalendar aria-hidden="true" /> Schedule interview
        </button>
      </div>
    </main>
  )
}

export default Profile
