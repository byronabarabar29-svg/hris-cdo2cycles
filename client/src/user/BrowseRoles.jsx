import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api.js'
import './User.css'

const MAX_ROLES = 3

const normalizeRole = (value = '') => String(value).trim().toLowerCase()

const summaryOf = (description = '') => {
  const text = String(description).replace(/\s+/g, ' ').trim()
  return text.length > 140 ? `${text.slice(0, 137).trimEnd()}…` : text
}

const typeLabel = (type) =>
  type ? type.charAt(0).toUpperCase() + type.slice(1) : 'Full-time'

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }).format(
        new Date(value)
      )
    : ''

/** Applicant page: open roles minus the ones already applied for, capped at 3 applications. */
export const BrowseRoles = () => {
  const { id } = useParams()
  const homeTo = `/user/${id ?? '1'}/index`
  const [jobs, setJobs] = useState([])
  const [applied, setApplied] = useState([])
  const [state, setState] = useState({ status: 'loading', error: '' })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setState({ status: 'loading', error: '' })

    Promise.all([api.listJobs('?status=open'), api.myApplications()])
      .then(([jobsData, appliedData]) => {
        if (!active) return
        setJobs(Array.isArray(jobsData) ? jobsData : [])
        setApplied(Array.isArray(appliedData) ? appliedData : [])
        setState({ status: 'ready', error: '' })
      })
      .catch((error) => {
        if (active) setState({ status: 'error', error: error.message })
      })

    return () => {
      active = false
    }
  }, [reloadKey])

  const availableJobs = useMemo(
    () => jobs.filter((job) => {
      const matchingApplications = applied.filter(
        (item) =>
          (item.job && String(item.job) === String(job._id)) ||
          normalizeRole(item.position) === normalizeRole(job.title)
      )
      if (matchingApplications.some((item) => item.status !== 'Rejected')) return false
      return (
        matchingApplications.length === 0 ||
        matchingApplications.some(
          (item) => item.reapplication?.granted && !item.reapplication.usedAt
        )
      )
    }),
    [jobs, applied]
  )

  const appliedCount = applied.filter((item) => item.status !== 'Rejected').length
  const remaining = Math.max(0, MAX_ROLES - appliedCount)
  const atLimit = appliedCount >= MAX_ROLES
  const roleWord = (count) => `${count === 1 ? 'role' : 'roles'}`

  return (
    <div className="user-page">
      <section className="user-panel" aria-labelledby="browse-roles-title">
        <div className="user-panel__head">
          <div>
            <p className="user-eyebrow">My applications</p>
            <h1 className="user-title" id="browse-roles-title">Browse roles</h1>
            <p className="user-subtitle">
              Find another role at CDO 2 Cycles. Roles you already applied for stay hidden unless HR gives you another chance.
            </p>
          </div>
          <span className="user-count" aria-label={`${appliedCount} of ${MAX_ROLES} roles applied`}>
            {appliedCount} / {MAX_ROLES} applied
          </span>
        </div>
        <p className={atLimit ? 'user-note user-note--warning' : 'user-note'}>
          <strong>
            {atLimit
              ? 'You have reached the limit of 3 roles.'
              : `You can apply to ${remaining} more ${roleWord(remaining)}.`}
          </strong>{' '}
          {atLimit
            ? 'Contact HR if you need to change an application.'
            : 'Rejected applications do not use a role slot. To apply again for the same role, HR must give you another chance.'}
        </p>
      </section>

      <section className="user-panel user-roles" aria-labelledby="open-roles-title">
        <div className="user-panel__head">
          <h2 id="open-roles-title">Open roles</h2>
          <span className="user-count" aria-label={`${availableJobs.length} open roles available`}>
            {availableJobs.length} available
          </span>
        </div>

        {state.status === 'loading' && (
          <div role="status" aria-live="polite" className="user-roles__skeletons">
            <span className="visually-hidden">Loading open roles…</span>
            <div className="user-role-card user-role-card--skeleton" aria-hidden="true" />
            <div className="user-role-card user-role-card--skeleton" aria-hidden="true" />
          </div>
        )}

        {state.status === 'error' && (
          <div className="user-referral__banner" role="alert">
            <p className="user-roles__error-text">We could not load the open roles. {state.error}</p>
            <button
              type="button"
              className="user-btn user-btn--ghost"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Retry
            </button>
          </div>
        )}

        {state.status === 'ready' && availableJobs.length === 0 && (
          <div className="user-roles__empty">
            <p className="user-subtitle">
              No new roles right now. Check back later, or return to your dashboard.
            </p>
            <Link className="user-btn user-btn--ghost" to={homeTo}>
              Back to dashboard
            </Link>
          </div>
        )}

        {state.status === 'ready' && availableJobs.length > 0 && (
          <ul className="user-role-list">
            {availableJobs.map((job) => {
              const reapplicationAvailable = applied.some(
                (item) =>
                  item.status === 'Rejected' &&
                  item.reapplication?.granted &&
                  !item.reapplication.usedAt &&
                  ((item.job && String(item.job) === String(job._id)) ||
                    normalizeRole(item.position) === normalizeRole(job.title))
              )
              return (
                <li className="user-role-card" key={job._id}>
                  <div className="user-role-card__head">
                    <h3 className="user-role-card__title">{job.title}</h3>
                    <span className="status status--success">Open</span>
                  </div>
                  <p className="user-role-card__meta">
                    <span>{job.department || 'General'}</span>
                    <span>{job.location || 'Cagayan de Oro City'}</span>
                    <span>{typeLabel(job.type)}</span>
                    {job.createdAt && <span>Posted {formatDate(job.createdAt)}</span>}
                  </p>
                  <p className="user-role-card__summary">{summaryOf(job.description)}</p>
                  {reapplicationAvailable && (
                    <p className="user-note user-note--warning">
                      HR invited you to apply again for this role.
                    </p>
                  )}
                  {atLimit ? (
                    <button type="button" className="user-btn" disabled>
                      Apply for this role
                    </button>
                  ) : (
                    <Link
                      className="user-btn"
                      to={`/user/${id}/apply?job=${encodeURIComponent(job._id)}`}
                      aria-label={`${reapplicationAvailable ? 'Apply again' : 'Apply'} for ${job.title}`}
                    >
                      {reapplicationAvailable ? 'Apply again' : 'Apply for this role'}
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
