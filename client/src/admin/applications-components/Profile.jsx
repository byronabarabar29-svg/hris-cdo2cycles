import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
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
  IoIosCheckmarkCircle,
} from 'react-icons/io'
import { ApplicationTimeline, badgeForStatus } from './ApplicationTimeline'
import { ApplicantCredentials } from './ApplicantCredentials'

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

const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 px-(--space-16) rounded-(--radius-pill) bg-(--brand) text-(--on-brand) text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) disabled:opacity-50 disabled:cursor-not-allowed'

const ghostButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 px-(--space-16) rounded-(--radius-pill) border border-(--brand) text-(--brand) text-xs font-bold uppercase tracking-wide hover:bg-(--info-bg) disabled:opacity-50 disabled:cursor-not-allowed'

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
  const navigate = useNavigate()
  const [application, setApplication] = useState(null)
  const [applicant, setApplicant] = useState(null)
  const [credentialsLoading, setCredentialsLoading] = useState(false)
  const [loadState, setLoadState] = useState('loading')
  const [message, setMessage] = useState('')
  const [credentialReview, setCredentialReview] = useState(null)
  const [attempts, setAttempts] = useState([])
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewMessage, setReviewMessage] = useState('')

  const refreshReviewData = async (applicationId) => {
    const [credentials, examAttempts] = await Promise.all([
      api.getCredentialsReview(applicationId),
      api.getExamAttempts(applicationId),
    ])
    setCredentialReview(credentials)
    setAttempts(examAttempts)
  }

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

  useEffect(() => {
    if (!application?._id) {
      setCredentialReview(null)
      setAttempts([])
      return undefined
    }
    let active = true
    refreshReviewData(application._id)
      .then(() => {
        if (active) setReviewMessage('')
      })
      .catch((requestError) => {
        if (active) setReviewMessage(requestError.message)
      })
    return () => {
      active = false
    }
  }, [application?._id])

  const download = async (path) => {
    setMessage('')
    try {
      await path()
    } catch (error) {
      setMessage(error.message)
      notify('error', 'Download failed', error.message)
    }
  }

  const approveCredentials = async () => {
    setReviewBusy(true)
    setReviewMessage('')
    try {
      const data = await api.approveCredentials(id)
      setApplication(data.application)
      await refreshReviewData(id)
      setReviewMessage(data.message)
      notify('success', 'Credentials approved', data.message)
    } catch (requestError) {
      setReviewMessage(requestError.message)
      notify('error', 'Could not approve credentials', requestError.message)
    } finally {
      setReviewBusy(false)
    }
  }

  const openAttempt = (attemptId) => {
    navigate(`/admin/exams?attempt=${attemptId}`)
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
        <span className={`status ${badgeForStatus(application.status)}`}>{application.status}</span>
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
              <ApplicationTimeline status={application.status} />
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
            aria-labelledby="hiring-review-heading"
            className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
          >
            <div className="flex flex-wrap items-center justify-between gap-(--space-8)">
              <h2 id="hiring-review-heading" className="text-lg font-bold uppercase text-(--ink)">
                Hiring review
              </h2>
              <span className={`status ${credentialReview?.status === 'approved' ? 'status--success' : 'status--warning'}`}>
                {credentialReview?.status === 'approved' ? 'Exam unlocked' : 'Credentials pending'}
              </span>
            </div>

            {reviewMessage && (
              <p role="status" className="mt-(--space-16) text-sm text-(--muted)">{reviewMessage}</p>
            )}

            <div className="mt-(--space-16) grid grid-cols-1 sm:grid-cols-2 gap-(--space-24)">
              <div>
                <h3 className="text-sm font-bold uppercase text-(--ink)">Credentials</h3>
                {!credentialReview ? (
                  <p className="mt-(--space-8) text-sm text-(--muted)" role="status">Loading review checklist…</p>
                ) : credentialReview.status === 'approved' ? (
                  <p className="mt-(--space-8) text-sm text-(--muted)">
                    Approved by {credentialReview.byName || 'HR'} on {formatDate(credentialReview.at)}.
                    The applicant was emailed and can take the exam.
                  </p>
                ) : (
                  <>
                    <p className="mt-(--space-8) text-sm text-(--muted)">
                      Check these details before unlocking the exam:
                    </p>
                    {credentialReview.missing?.length ? (
                      <ul className="mt-(--space-8) space-y-(--space-8) text-sm text-(--danger)">
                        {credentialReview.missing.map((item) => (
                          <li key={item}>· {item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-(--space-8) text-sm text-(--success)">
                        All required details are ready. Government IDs stay optional.
                      </p>
                    )}
                    {credentialReview.usingDefaultSet && (
                      <p className="mt-(--space-8) text-xs text-(--muted)">
                        Testing with the placeholder question set. Role-specific questions can be added to
                        the server file later.
                      </p>
                    )}
                    <button
                      type="button"
                      className={`mt-(--space-14) ${primaryButtonClass}`}
                      onClick={approveCredentials}
                      disabled={reviewBusy || Boolean(credentialReview.missing?.length)}
                    >
                      <IoIosCheckmarkCircle size={16} aria-hidden="true" />
                      {reviewBusy ? 'Approving…' : 'Approve credentials & notify applicant'}
                    </button>
                  </>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold uppercase text-(--ink)">Exam results</h3>
                <p className="mt-(--space-8) text-xs text-(--muted)">
                  Open a result on the Exams page to see the full answer sheet.
                </p>
                {attempts.length ? (
                  <ul className="mt-(--space-8) space-y-(--space-8)">
                    {attempts.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className={`w-full text-left ${ghostButtonClass}`}
                          onClick={() => openAttempt(item.id)}
                        >
                          <span className="font-bold">View result · attempt {item.attempt}</span>
                          <span className="ml-auto">
                            {item.submittedAt
                              ? `${item.score}/${item.total} · ${item.passed ? 'Passed' : 'Not passed'}`
                              : 'In progress'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-(--space-8) text-sm text-(--muted)">
                    No exam submitted yet. The applicant can start once credentials are approved.
                  </p>
                )}
              </div>
            </div>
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
