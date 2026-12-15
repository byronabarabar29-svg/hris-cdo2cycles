import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api.js'
import { ApplicationForm } from '../components/ApplicationForm.jsx'
import './User.css'

const MAX_ROLES = 3

const normalizeRole = (value = '') => String(value).trim().toLowerCase()

const typeLabel = (type) =>
  type ? type.charAt(0).toUpperCase() + type.slice(1) : 'Full-time'

/** Signed-in applicant apply page. It stays inside the user layout and reuses the public form. */
export const UserApply = () => {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const jobId = searchParams.get('job')
  const base = `/user/${id ?? '1'}`
  const rolesTo = `${base}/roles`

  const [job, setJob] = useState(null)
  const [applied, setApplied] = useState([])
  const [status, setStatus] = useState('loading')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setStatus('loading')
    setError('')

    const load = async () => {
      try {
        const [jobData, appliedData] = await Promise.all([
          jobId ? api.getJob(jobId) : Promise.resolve(null),
          api.myApplications(),
        ])
        if (!active) return
        setJob(jobData)
        setApplied(Array.isArray(appliedData) ? appliedData : [])
        setStatus('ready')
      } catch (requestError) {
        if (!active) return
        setJob(null)
        setApplied([])
        setError(requestError.message)
        setStatus('ready')
      }
    }

    load()
    return () => {
      active = false
    }
  }, [jobId, reloadKey])

  const matchingApplications = job
    ? applied.filter(
        (item) =>
          (item.job && String(item.job) === String(job._id)) ||
          normalizeRole(item.position) === normalizeRole(job.title)
      )
    : []
  const reapplicationAvailable = matchingApplications.some(
    (item) => item.status === 'Rejected' && item.reapplication?.granted && !item.reapplication.usedAt
  )
  const alreadyApplied =
    matchingApplications.some((item) => item.status !== 'Rejected') ||
    (matchingApplications.length > 0 && !reapplicationAvailable)
  const activeApplications = applied.filter((item) => item.status !== 'Rejected')
  const atLimit = activeApplications.length >= MAX_ROLES
  const blocked = atLimit || alreadyApplied

  const meta = job
    ? [job.department, typeLabel(job.type), job.location].filter(Boolean).join(' · ')
    : 'Choose the role or roles you have not applied for yet. It takes about 2 minutes.'

  return (
    <div className="user-page">
      <section className="user-panel" aria-labelledby="user-apply-title">
        <div className="user-panel__head">
          <div>
            <p className="user-eyebrow">My applications</p>
            <h1 className="user-title" id="user-apply-title">
              {job ? `Apply for ${job.title}` : 'Apply for another role'}
            </h1>
            <p className="user-subtitle">{status === 'loading' ? 'Loading the role…' : meta}</p>
          </div>
          <span className="user-count" aria-label={`${activeApplications.length} of ${MAX_ROLES} roles applied`}>
            {activeApplications.length} / {MAX_ROLES} applied
          </span>
        </div>
        <Link className="user-btn user-btn--ghost" to={rolesTo}>
          <span aria-hidden="true">←</span> Back to roles
        </Link>
      </section>

      {status === 'loading' && (
        <section className="user-panel" role="status" aria-live="polite">
          <p className="user-subtitle">Loading your application details…</p>
        </section>
      )}

      {status === 'ready' && blocked && (
        <section className="user-panel">
          <p className="user-note user-note--warning">
            <strong>
              {atLimit
                ? 'You have reached the limit of 3 roles.'
                : 'You already applied for this role.'}
            </strong>{' '}
            {atLimit
              ? 'Contact HR if you need to change an application.'
              : 'Choose a different open role instead.'}
          </p>
          <Link className="user-btn" to={rolesTo}>
            Browse other roles
          </Link>
        </section>
      )}

      {status === 'ready' && !blocked && error && (
        <section className="user-panel">
          <div className="user-referral__banner" role="alert">
            <p className="user-roles__error-text">
              We could not load that role. {error} You can still send a general application.
            </p>
            <button
              type="button"
              className="user-btn user-btn--ghost"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Retry
            </button>
          </div>
        </section>
      )}

      {status === 'ready' && !blocked && (
        <section className="user-panel" aria-labelledby="user-apply-form-title">
          <h2 id="user-apply-form-title">Application form</h2>
          <p className="user-subtitle">
            {reapplicationAvailable
              ? 'HR gave you another chance to apply for this role. Submit one new application below.'
              : 'We have saved your details from your account. Check them, add a short note if you like, then send the application.'}
          </p>
          <ApplicationForm job={job} />
        </section>
      )}
    </div>
  )
}
