import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api.js'
import { notify } from '../../utils/notify.js'
import { useSession } from '../../layout/SessionGuard.jsx'
import { USER_STATUS_LABELS, isManager } from '../../utils/roles.js'
import {
  IoIosArrowBack,
  IoIosMail,
  IoIosPhonePortrait,
  IoIosTime,
  IoIosDocument,
  IoIosDownload,
  IoIosBusiness,
  IoIosUndo,
} from 'react-icons/io'
import { ApplicationTimeline, badgeForStatus } from './ApplicationTimeline'
import { ApplicantCredentials } from './ApplicantCredentials'

const statuses = ['New', 'In review', 'Interview', 'Offer', 'Hired', 'Rejected']

const initialsOf = (name) =>
  String(name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(value))
    : '—'

const nameOf = (application) =>
  application?.name ||
  `${application?.firstName || ''} ${application?.lastName || ''}`.trim()

const backLinkClass =
  'inline-flex min-h-11 items-center gap-2 text-sm font-bold text-(--brand) underline underline-offset-4 hover:text-(--brand-deep)'

/** Applicant -> Employee -> Former employee. Shown to Sudo and RST Admin only. */
const EmploymentStatusField = ({ applicant, onSaved }) => {
  const [saving, setSaving] = useState(false)
  const [note, setNote] = useState('')

  const change = async (event) => {
    const status = event.target.value
    setSaving(true)
    setNote('')
    try {
      const patch = { status }
      const now = new Date()
      const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
      if (status === 'employee' && !applicant.dateHired) patch.dateHired = today
      if (status === 'former_employee' && !applicant.dateSeparated) patch.dateSeparated = today
      const updated = await api.setUserStatus(applicant.id, patch)
      onSaved(updated)
      setNote(`Saved: ${USER_STATUS_LABELS[updated.status]}.`)
    } catch (error) {
      setNote(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <label htmlFor="profile-employment" className="block text-xs font-bold uppercase text-(--muted) mb-(--space-8)">
        Person status
      </label>
      <select
        id="profile-employment"
        value={applicant.status || 'applicant'}
        disabled={saving}
        onChange={change}
        aria-describedby={note ? 'profile-employment-note' : undefined}
        className="w-full min-h-11 px-(--space-14) text-sm border border-(--field-border) rounded-(--radius-sm) bg-(--surface) text-(--ink) outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2 disabled:opacity-50"
      >
        {Object.entries(USER_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      {note && (
        <p id="profile-employment-note" role="status" className="mt-(--space-8) text-sm text-(--muted)">{note}</p>
      )}
    </div>
  )
}

const Profile = () => {
  const { user: sessionUser } = useSession()
  const canManagePeople = isManager(sessionUser)
  const { id } = useParams()
  const [application, setApplication] = useState(null)
  const [applicant, setApplicant] = useState(null)
  const [credentialsLoading, setCredentialsLoading] = useState(false)
  const [status, setStatus] = useState('New')
  const [loadState, setLoadState] = useState('loading')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [undoStatus, setUndoStatus] = useState(null)

  useEffect(() => {
    if (!id) {
      setLoadState('error')
      return undefined
    }
    let active = true
    const loadApplication = async () => {
      try {
        const data = await api.getApplication(id)
        if (!active) return
        setApplication(data)
        setStatus(data.status || 'New')
        setLoadState('ready')
      } catch {
        if (active) setLoadState('error')
      }
    }
    loadApplication()
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    let active = true
    if (!application?.user) {
      setApplicant(null)
      setCredentialsLoading(false)
      return () => {
        active = false
      }
    }

    setCredentialsLoading(true)
    api.getUser(application.user)
      .then((data) => {
        if (active) setApplicant(data)
      })
      .catch(() => {
        if (active) setApplicant(null)
      })
      .finally(() => {
        if (active) setCredentialsLoading(false)
      })
    return () => {
      active = false
    }
  }, [application?.user])

  const download = async (path) => {
    setMessage('')
    try {
      await path()
    } catch (error) {
      setMessage(error.message)
      notify('error', 'Download failed', error.message)
    }
  }

  const handleStatusChange = async (event) => {
    const nextStatus = event.target.value
    setBusy(true)
    setMessage('')
    try {
      const updated = await api.updateApplication(id, {
        status: nextStatus,
        note: '',
      })
      setApplication(updated)
      setStatus(updated.status || nextStatus)
      setUndoStatus(application.status)
      setMessage(`Status changed to ${nextStatus}.`)
      notify('success', 'Status updated', `The application is now ${nextStatus}.`)
    } catch (requestError) {
      setMessage(requestError.message)
      notify('error', 'Status update failed', requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const resetStatus = async () => {
    if (!undoStatus) return
    setBusy(true)
    setMessage('')
    try {
      const updated = await api.updateApplication(id, {
        status: undoStatus,
        note: '',
      })
      setApplication(updated)
      setStatus(updated.status || undoStatus)
      setMessage(`Status restored to ${undoStatus}.`)
      setUndoStatus(null)
      notify('success', 'Status restored', `The application is back to ${undoStatus}.`)
    } catch (requestError) {
      setMessage(requestError.message)
      notify('error', 'Could not restore status', requestError.message)
    } finally {
      setBusy(false)
    }
  }

  if (loadState === 'loading') {
    return (
      <div className="max-w-(--container-max) mx-auto px-(--space-16) py-(--space-32)">
        <p className="text-sm text-(--muted)" role="status">Loading application…</p>
      </div>
    )
  }

  if (loadState === 'error' || !application) {
    return (
      <div className="max-w-(--container-max) mx-auto px-(--space-16) py-(--space-32)">
        <Link to="/admin/applications" className={backLinkClass}>
          <IoIosArrowBack aria-hidden="true" /> Back to applications
        </Link>
        <section
          aria-labelledby="application-not-found"
          className="mt-(--space-16) bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16)"
        >
          <h1 id="application-not-found" className="text-2xl font-extrabold uppercase text-(--brand)">
            Application not found
          </h1>
          <p className="mt-(--space-16) text-sm text-(--ink)">
            This application could not be loaded. Return to applications and choose another one.
          </p>
        </section>
      </div>
    )
  }

  return (
    <div className="max-w-(--container-wide) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <Link to="/admin/applications" className={backLinkClass}>
        <IoIosArrowBack aria-hidden="true" /> Back to applications
      </Link>

      <header className="mt-(--space-16) mb-(--space-24) flex flex-wrap items-center justify-between gap-(--space-16)">
        <div className="flex items-start gap-(--space-16)">
          <span
            aria-hidden="true"
            className="inline-flex items-center justify-center w-16 h-16 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-xl font-extrabold text-(--info)"
          >
            {initialsOf(nameOf(application))}
          </span>
          <div>
            <p className="text-sm text-(--muted)">Application profile</p>
            <h1 className="mt-(--space-8) text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
              {nameOf(application)}
            </h1>
            <p className="mt-(--space-8) text-sm text-(--muted)">
              Applied for {application.position}
            </p>
          </div>
        </div>
        <span className={`status ${badgeForStatus(status)}`}>{status}</span>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-(--space-16) items-start">
        <div className="space-y-(--space-16)">
          <section
            aria-labelledby="application-details-heading"
            className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
          >
            <div className="flex flex-wrap items-center justify-between gap-(--space-8) pb-(--space-16) border-b border-(--border)">
              <h2 id="application-details-heading" className="text-lg font-bold uppercase text-(--ink)">
                Application details
              </h2>
              <span className="text-xs text-(--muted)">ID {application._id}</span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-(--space-24) gap-y-(--space-14) py-(--space-16)">
              <div>
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosBusiness aria-hidden="true" /> Application ID
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink) break-all">{application._id}</dd>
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
                <dd className="mt-(--space-8) text-sm text-(--ink)">{application.phone || '—'}</dd>
              </div>
              <div>
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosBusiness aria-hidden="true" /> Job
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink)">{application.position}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosTime aria-hidden="true" /> Received
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink)">{formatDate(application.createdAt)}</dd>
              </div>
            </dl>

            {application.note && (
              <div className="border-t border-(--border) pt-(--space-24)">
                <h2 className="text-sm font-bold uppercase text-(--muted)">Applicant note</h2>
                <p className="mt-(--space-8) text-sm leading-relaxed text-(--ink) border-l-4 border-(--info) bg-(--info-bg) px-(--space-16) py-(--space-14) rounded-r-(--radius-sm)">
                  {application.note}
                </p>
              </div>
            )}
          </section>

          <section
            aria-labelledby="application-progress-heading"
            className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
          >
            <h2 id="application-progress-heading" className="text-lg font-bold uppercase text-(--ink)">
              Progress
            </h2>
            <div className="mt-(--space-16)">
              <ApplicationTimeline status={status} />
            </div>
            {(application.timeline || []).length > 0 && (
              <ul className="mt-(--space-24) border-t border-(--border) pt-(--space-16) space-y-(--space-8)">
                {[...application.timeline].reverse().map((entry) => (
                  <li key={entry._id || `${entry.at}-${entry.status}`} className="text-sm text-(--ink)">
                    <strong>{entry.status}</strong> · {formatDate(entry.at)}
                    {entry.note ? ` — ${entry.note}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="application-actions-heading"
            className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
          >
            <h2 id="application-actions-heading" className="text-lg font-bold uppercase text-(--ink)">
              Manage application
            </h2>

            {message && (
              <p role="status" className="mt-(--space-16) text-sm text-(--muted)">{message}</p>
            )}

            <div className="mt-(--space-16) grid grid-cols-1 sm:grid-cols-2 gap-(--space-24)">
              <div>
                <label htmlFor="profile-status" className="block text-xs font-bold uppercase text-(--muted) mb-(--space-8)">
                  Change status
                </label>
                <select
                  id="profile-status"
                  value={status}
                  disabled={busy}
                  onChange={handleStatusChange}
                  className="w-full min-h-11 px-(--space-14) text-sm border border-(--field-border) rounded-(--radius-sm) bg-(--surface) text-(--ink) outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2 disabled:opacity-50"
                >
                  {statuses.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
                {undoStatus && (
                  <button
                    type="button"
                    onClick={resetStatus}
                    className="mt-(--space-8) inline-flex min-h-11 items-center gap-1 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
                  >
                    <IoIosUndo aria-hidden="true" /> Undo
                  </button>
                )}
              </div>
              {applicant && canManagePeople && (
                <EmploymentStatusField applicant={applicant} onSaved={setApplicant} />
              )}

              <div>
                <p className="text-xs font-bold uppercase text-(--muted) mb-(--space-8)">Documents</p>
                {application.resume ? (
                  <>
                    <div className="flex items-center gap-(--space-14) rounded-(--radius-sm) border border-(--border) p-(--space-14)">
                      <IoIosDocument size={24} className="text-(--brand) shrink-0" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-(--ink)">{application.resume}</p>
                        <p className="text-xs text-(--muted)">Résumé</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => download(() => api.downloadResume(application._id))}
                      className="mt-(--space-14) inline-flex min-h-11 items-center gap-2 px-(--space-16) rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep)"
                    >
                      <IoIosDownload aria-hidden="true" /> Download résumé
                    </button>
                  </>
                ) : (
                  <p className="text-sm text-(--muted)">No résumé was uploaded.</p>
                )}
                {(application.additionalFiles || []).map((filename, index) => (
                  <button
                    key={filename}
                    type="button"
                    onClick={() => download(() => api.downloadAttachment(application._id, index))}
                    className="mt-(--space-8) flex w-full items-center gap-(--space-14) rounded-(--radius-sm) border border-(--border) p-(--space-14) text-left text-sm text-(--brand) hover:bg-(--info-bg)"
                  >
                    <IoIosDocument size={20} aria-hidden="true" />
                    <span className="truncate">{filename}</span>
                    <IoIosDownload size={18} className="ml-auto shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        <ApplicantCredentials
          applicant={applicant}
          loading={credentialsLoading}
          className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
        />
      </div>
    </div>
  )
}

export default Profile
