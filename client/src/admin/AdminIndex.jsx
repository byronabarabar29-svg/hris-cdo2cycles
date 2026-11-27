import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { SkeletonList } from '../components/SkeletonList.jsx'
import { notify } from '../utils/notify.js'
import {
  IoIosBriefcase,
  IoIosPeople,
  IoIosCalendar,
  IoIosCheckmarkCircle,
  IoIosAlert,
  IoIosArrowForward,
  IoIosTime,
} from 'react-icons/io'
import { badgeForStatus } from './applications-components/ApplicationTimeline.jsx'
import './admin-modal.css'

const initialsOf = (name) =>
  String(name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

const relativeTime = (value) => {
  if (!value) return '—'
  const diff = Date.now() - new Date(value).getTime()
  const hours = Math.floor(diff / 3_600_000)
  if (hours < 1) return 'Less than an hour ago'
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`
  return new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(value)
  )
}

export const AdminIndex = () => {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [counts, setCounts] = useState({ total: 0, new: 0, interview: 0 })
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [dismissed, setDismissed] = useState([])
  const [resolveTarget, setResolveTarget] = useState(null)
  const [resolveNote, setResolveNote] = useState('')
  const resolveDialogRef = useRef(null)
  const resolveTriggerRef = useRef(null)
  const attentionHeadingRef = useRef(null)

  useEffect(() => {
    let active = true
    setLoadState('loading')
    const loadDashboard = async () => {
      try {
        const [jobData, applicationData] = await Promise.all([
          api.listJobs(),
          api.listApplications(),
        ])
        if (!active) return
        setJobs(jobData)
        setApplications(applicationData.items)
        setCounts(applicationData.counts)
        setLoadState('ready')
      } catch (requestError) {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
      }
    }
    loadDashboard()
    return () => {
      active = false
    }
  }, [reloadKey])

  const openJobs = jobs.filter((job) => job.status === 'open')
  const recentJobs = jobs.filter(
    (job) => Date.now() - new Date(job.createdAt).getTime() < 7 * 24 * 3_600_000
  )
  const agedNew = applications.filter(
    (application) =>
      application.status === 'New' &&
      Date.now() - new Date(application.createdAt).getTime() > 3 * 24 * 3_600_000
  ).length
  const hiredCount = applications.filter((application) => application.status === 'Hired').length
  const noApplicantJobs = openJobs.filter((job) => !job.applicantCount)

  const attentionItems = useMemo(() => {
    const items = []
    if (agedNew > 0) {
      items.push({
        id: 'aged',
        title: 'Aged applications',
        text: `${agedNew} application${agedNew === 1 ? '' : 's'} have been waiting in “New” for more than 3 days.`,
        action: 'Review applications',
        to: '/admin/applications',
      })
    }
    if (noApplicantJobs.length > 0) {
      items.push({
        id: 'no-applicants',
        title: 'Jobs need applicants',
        text: `${noApplicantJobs.map((job) => job.title).join(', ')} ${noApplicantJobs.length === 1 ? 'has' : 'have'} been open with no applicants.`,
        action: 'View jobs',
        to: '/admin/jobs',
      })
    }
    return items.filter((item) => !dismissed.includes(item.id))
  }, [agedNew, noApplicantJobs, dismissed])

  const stats = [
    {
      label: 'Open jobs',
      value: openJobs.length,
      hint: `${recentJobs.length} posted this week`,
      icon: IoIosBriefcase,
      iconClass: 'bg-(--info-bg) text-(--info)',
    },
    {
      label: 'New applications',
      value: counts.new,
      hint: `${agedNew} waiting over 3 days`,
      icon: IoIosPeople,
      iconClass: 'bg-(--warning-bg) text-(--warning)',
    },
    {
      label: 'Interviews',
      value: counts.interview,
      hint: 'Currently in interview stage',
      icon: IoIosCalendar,
      iconClass: 'bg-(--info-bg) text-(--info)',
    },
    {
      label: 'Hired',
      value: hiredCount,
      hint: 'Across all applications',
      icon: IoIosCheckmarkCircle,
      iconClass: 'bg-(--success-bg) text-(--success)',
    },
  ]

  const openResolve = (item, event) => {
    setResolveTarget(item)
    setResolveNote('')
    resolveTriggerRef.current = event.currentTarget
    resolveDialogRef.current?.showModal()
  }

  const closeResolve = () => resolveDialogRef.current?.close()

  const handleResolve = (event) => {
    event.preventDefault()
    if (!resolveTarget) return
    setDismissed((current) => [...current, resolveTarget.id])
    notify(
      'success',
      'Reminder dismissed',
      `${resolveTarget.title} was dismissed for this session.`
    )
    closeResolve()
  }

  const handleDialogClose = () => {
    const trigger = resolveTriggerRef.current
    if (trigger && document.contains(trigger)) trigger.focus()
    else attentionHeadingRef.current?.focus()
  }

  const today = new Intl.DateTimeFormat('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date())

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">Dashboard</h1>
          <p className="text-sm text-(--muted) mt-1">{today} · Cagayan de Oro City</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/admin/applications')}
          className="inline-flex items-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors"
        >
          View all applications <IoIosArrowForward />
        </button>
      </div>

      {loadState === 'error' && (
        <div role="alert" className="mb-6 flex flex-wrap items-center gap-4">
          <p className="text-sm text-(--danger)">
            We could not load the dashboard. {loadError} Please try again.
          </p>
          <button
            type="button"
            className="min-h-11 px-4 rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase text-(--brand)"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Retry
          </button>
        </div>
      )}
      {loadState === 'loading' && (
        <div className="mb-6">
          <SkeletonList framed rows={3} label="Loading dashboard…" />
        </div>
      )}

      <section aria-label="Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <div key={s.label} className="bg-white border border-(--border) rounded-(--radius-md) p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-3xl font-extrabold text-(--ink) leading-none">{s.value}</p>
                <p className="text-xs font-bold uppercase text-(--muted) mt-2">{s.label}</p>
              </div>
              <span className={`inline-flex items-center justify-center w-11 h-11 rounded-(--radius-md) ${s.iconClass}`}>
                <s.icon size={22} aria-hidden="true" />
              </span>
            </div>
            <p className="text-sm text-(--muted) mt-3">{s.hint}</p>
          </div>
        ))}
      </section>

      <section aria-label="Needs attention" className="bg-white border border-(--border) rounded-(--radius-md) mb-8">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-(--border)">
          <IoIosAlert className="text-(--warning)" aria-hidden="true" />
          <h2 ref={attentionHeadingRef} tabIndex={-1} className="text-sm font-bold uppercase text-(--ink)">
            Needs attention
          </h2>
        </div>

        {loadState === 'ready' && attentionItems.length === 0 ? (
          <p className="flex items-center gap-2 px-5 py-6 text-sm text-(--muted)">
            <IoIosCheckmarkCircle className="text-(--success)" aria-hidden="true" />
            All caught up. No items need attention.
          </p>
        ) : (
          <ul>
            {attentionItems.map((item) => (
              <li key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-(--border) last:border-b-0">
                <p className="text-sm text-(--ink) max-w-[70ch]">
                  <span className="font-bold">{item.title} · </span>
                  {item.text}
                </p>
                <div className="flex flex-wrap items-center gap-2 sm:gap-4 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate(item.to)}
                    className="inline-flex items-center gap-1 min-h-11 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
                  >
                    {item.action} <IoIosArrowForward aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={(event) => openResolve(item, event)}
                    className="inline-flex items-center justify-center min-h-11 px-3 rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase text-(--brand) hover:bg-(--info-bg) transition-colors"
                  >
                    Dismiss
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Recent applications" className="bg-white border border-(--border) rounded-(--radius-md)">
        <div className="flex items-center justify-between px-5 py-4 border-b border-(--border)">
          <h2 className="text-sm font-bold uppercase text-(--ink)">Recent applications</h2>
          <button
            type="button"
            onClick={() => navigate('/admin/applications')}
            className="min-h-11 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
          >
            See all
          </button>
        </div>
        {loadState === 'ready' && applications.length === 0 ? (
          <p className="px-5 py-6 text-sm text-(--muted)">No applications yet.</p>
        ) : (
          <ul>
            {applications.slice(0, 4).map((application) => (
              <li key={application._id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-(--border) last:border-b-0">
                <Link to={`/admin/applications/${application._id}`} className="flex items-center gap-3 no-underline min-h-11">
                  <span aria-hidden="true" className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-xs font-extrabold text-(--info)">
                    {initialsOf(`${application.firstName || ''} ${application.lastName || ''}`)}
                  </span>
                  <span>
                    <span className="block font-bold text-(--ink)">
                      {application.firstName} {application.lastName}
                    </span>
                    <span className="block text-sm text-(--muted)">{application.position}</span>
                  </span>
                </Link>
                <div className="flex items-center gap-4">
                  <span className={`status ${badgeForStatus(application.status)}`}>{application.status}</span>
                  <span className="inline-flex items-center gap-1 text-sm text-(--muted)">
                    <IoIosTime aria-hidden="true" /> {relativeTime(application.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <dialog ref={resolveDialogRef} className="admin-modal" aria-labelledby="resolve-title" onClose={handleDialogClose}>
        <div className="admin-modal__head">
          <h2 id="resolve-title">Dismiss: {resolveTarget?.title ?? 'item'}</h2>
          <button type="button" className="admin-modal__close" onClick={closeResolve} aria-label="Close dismiss dialog">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <p className="admin-modal__intro">
          Dismiss this reminder from your dashboard for this session. Nothing is saved to the server.
        </p>
        <div className="admin-modal__summary">{resolveTarget?.text}</div>
        <form className="admin-modal__form" onSubmit={handleResolve}>
          <div className="admin-modal__field admin-modal__field--full">
            <label htmlFor="resolve-note">Note (optional)</label>
            <textarea
              id="resolve-note"
              rows={3}
              value={resolveNote}
              onChange={(event) => setResolveNote(event.target.value)}
              placeholder="e.g. Followed up with the hiring team"
            />
          </div>
          <p className="admin-modal__note">
            This only hides the item on this device until you reload the dashboard.
          </p>
          <div className="admin-modal__actions">
            <button type="button" className="admin-modal__btn admin-modal__btn--ghost" onClick={closeResolve}>
              Cancel
            </button>
            <button type="submit" className="admin-modal__btn">Dismiss reminder</button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
