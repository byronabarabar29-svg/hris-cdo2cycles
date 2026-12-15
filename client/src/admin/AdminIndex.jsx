import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { SkeletonList } from '../components/SkeletonList.jsx'
import { notify } from '../utils/notify.js'
import {
  IoIosAlert,
  IoIosArrowForward,
  IoIosBriefcase,
  IoIosCheckmarkCircle,
  IoIosPeople,
  IoIosPulse,
  IoIosTime,
  IoIosTrendingDown,
  IoIosTrendingUp,
} from 'react-icons/io'
import { badgeForStatus } from './applications-components/ApplicationTimeline.jsx'
import './admin-modal.css'

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS
// Mirrors the server enum in server/src/models/Application.js.
const PIPELINE_STAGES = [
  'New',
  'In review',
  'Interview',
  'Background checking',
  'Requirements',
  'Offer',
  'Hired',
]
const ACTIVE_STAGES = new Set([
  'In review',
  'Interview',
  'Background checking',
  'Requirements',
  'Offer',
])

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

const applicantsLabel = (count) => `${count} applicant${count === 1 ? '' : 's'}`

const applicationsByStatus = (status) => `/admin/applications?status=${encodeURIComponent(status)}`

export const AdminIndex = () => {
  const [jobs, setJobs] = useState([])
  const [applications, setApplications] = useState([])
  const [counts, setCounts] = useState({ total: 0, new: 0, interview: 0, byStatus: {} })
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [dismissed, setDismissed] = useState([])
  const [resolveTarget, setResolveTarget] = useState(null)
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
        const applicationItems = applicationData.applications || applicationData.items || []
        const rawCounts = applicationData.counts || {}
        setJobs(Array.isArray(jobData) ? jobData : [])
        setApplications(applicationItems)
        setCounts({
          total: rawCounts.All ?? rawCounts.total ?? applicationItems.length,
          new: rawCounts.New ?? rawCounts.new ?? 0,
          interview: rawCounts.Interview ?? rawCounts.interview ?? 0,
          byStatus: rawCounts.byStatus || rawCounts,
        })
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

  const now = Date.now()
  const byStatus = counts.byStatus || {}
  const totalApplications = counts.total ?? applications.length
  const newCount = byStatus.New ?? counts.new ?? 0
  const inReviewCount = byStatus['In review'] ?? 0
  const interviewCount = byStatus.Interview ?? counts.interview ?? 0
  const hiredCount = byStatus.Hired ?? 0
  const rejectedCount = byStatus.Rejected ?? 0
  const inProcessCount = [...ACTIVE_STAGES].reduce(
    (sum, status) => sum + (byStatus[status] || 0),
    0
  )
  const furtherAlongCount = inProcessCount - inReviewCount - interviewCount

  const processHint = [
    inReviewCount ? `${inReviewCount} in review` : null,
    interviewCount ? `${interviewCount} interviewing` : null,
    furtherAlongCount ? `${furtherAlongCount} further along` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const openJobs = jobs.filter((job) => job.status === 'open')
  const recentJobs = jobs.filter((job) => now - new Date(job.createdAt).getTime() < WEEK_MS)
  const noApplicantJobs = openJobs.filter((job) => !job.applicantCount)

  const applicationsThisWeek = applications.filter(
    (application) => now - new Date(application.createdAt).getTime() < WEEK_MS
  ).length
  const previousWeekApplications = applications.filter((application) => {
    const age = now - new Date(application.createdAt).getTime()
    return age >= WEEK_MS && age < 2 * WEEK_MS
  }).length
  const weekChange =
    previousWeekApplications > 0
      ? Math.round(
          ((applicationsThisWeek - previousWeekApplications) / previousWeekApplications) * 100
        )
      : null

  const agedNew = applications.filter(
    (application) =>
      application.status === 'New' && now - new Date(application.createdAt).getTime() > 3 * DAY_MS
  ).length
  const stalled = applications.filter(
    (application) =>
      ACTIVE_STAGES.has(application.status) &&
      now - new Date(application.updatedAt || application.createdAt).getTime() > WEEK_MS
  ).length

  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const hiredThisMonth = applications.filter((application) => {
    if (application.status !== 'Hired') return false
    const hiredEntry = [...(application.timeline || [])]
      .reverse()
      .find((entry) => entry.status === 'Hired')
    const hiredAt = hiredEntry?.at || application.updatedAt
    return hiredAt && new Date(hiredAt) >= monthStart
  }).length

  const attentionItems = useMemo(() => {
    const items = []
    if (agedNew > 0) {
      items.push({
        id: 'aged',
        title: 'Aged applications',
        text: `${agedNew} application${agedNew === 1 ? '' : 's'} ${
          agedNew === 1 ? 'has' : 'have'
        } been waiting in “New” for more than 3 days.`,
        action: 'Review new applications',
        to: applicationsByStatus('New'),
      })
    }
    if (stalled > 0) {
      items.push({
        id: 'stalled',
        title: 'No recent activity',
        text: `${stalled} active application${stalled === 1 ? '' : 's'} ${
          stalled === 1 ? 'has' : 'have'
        } not been updated in over a week.`,
        action: 'Review applications',
        to: '/admin/applications',
      })
    }
    if (noApplicantJobs.length > 0) {
      const titles = noApplicantJobs.map((job) => job.title)
      const shown =
        titles.length > 2
          ? `${titles.slice(0, 2).join(', ')} and ${titles.length - 2} more`
          : titles.join(' and ')
      items.push({
        id: 'no-applicants',
        title: 'Jobs need applicants',
        text: `${shown} ${noApplicantJobs.length === 1 ? 'has' : 'have'} been open with no applicants.`,
        action: 'View open jobs',
        to: '/admin/jobs',
      })
    }
    return items.filter((item) => !dismissed.includes(item.id))
  }, [agedNew, stalled, noApplicantJobs, dismissed])

  const openRoles = [...openJobs]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5)

  const stats = [
    {
      label: 'Open jobs',
      value: openJobs.length,
      hint: recentJobs.length
        ? `${recentJobs.length} posted in the last 7 days`
        : 'No new postings this week',
      icon: IoIosBriefcase,
      iconClass: 'bg-info-bg text-info',
      to: '/admin/jobs',
    },
    {
      label: 'New applications',
      value: newCount,
      hint: agedNew ? `${agedNew} waiting over 3 days` : 'None older than 3 days',
      icon: IoIosPeople,
      iconClass: 'bg-warning-bg text-warning',
      to: applicationsByStatus('New'),
    },
    {
      label: 'In progress',
      value: inProcessCount,
      hint: processHint || 'No applications in progress',
      icon: IoIosPulse,
      iconClass: 'bg-info-bg text-info',
      to: '/admin/applications',
    },
    {
      label: 'Hired',
      value: hiredCount,
      hint: hiredThisMonth ? `${hiredThisMonth} hired this month` : 'No hires this month',
      icon: IoIosCheckmarkCircle,
      iconClass: 'bg-success-bg text-success',
      to: applicationsByStatus('Hired'),
    },
  ]

  const openResolve = (item, event) => {
    setResolveTarget(item)
    resolveTriggerRef.current = event.currentTarget
    resolveDialogRef.current?.showModal()
  }

  const closeResolve = () => resolveDialogRef.current?.close()

  const handleResolve = () => {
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

  const trend =
    weekChange === null ? (
      <span className="text-sm text-muted">No applications last week</span>
    ) : weekChange === 0 ? (
      <span className="text-sm text-muted">Same as last week</span>
    ) : (
      <span
        className={`inline-flex items-center gap-1 text-sm font-bold ${
          weekChange > 0 ? 'text-success' : 'text-danger'
        }`}
      >
        {weekChange > 0 ? (
          <IoIosTrendingUp aria-hidden="true" />
        ) : (
          <IoIosTrendingDown aria-hidden="true" />
        )}
        {weekChange > 0 ? '+' : ''}
        {weekChange}% vs last week
      </span>
    )

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-(--space-32)">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-brand">Dashboard</h1>
          <p className="text-sm text-muted mt-1">{today} · Cagayan de Oro City</p>
        </div>
        <Link
          to="/admin/applications"
          className="inline-flex items-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-brand text-on-brand text-xs font-bold uppercase tracking-wide no-underline hover:bg-brand-deep transition-colors"
        >
          Review applications <IoIosArrowForward aria-hidden="true" />
        </Link>
      </div>

      {loadState === 'error' && (
        <div role="alert" className="mb-6 flex flex-wrap items-center gap-4">
          <p className="text-sm text-danger">
            We could not load the dashboard. {loadError} Please try again.
          </p>
          <button
            type="button"
            className="min-h-11 px-4 rounded-(--radius-pill) border border-brand text-xs font-bold uppercase text-brand"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {loadState === 'loading' && <SkeletonList framed rows={4} label="Loading dashboard…" />}

      {loadState === 'ready' && (
        <>
          <section
            aria-label="Summary"
            className="grid grid-cols-1 gap-(--space-16) sm:grid-cols-2 lg:grid-cols-4 mb-(--space-24)"
          >
            {stats.map((stat) => (
              <Link
                key={stat.label}
                to={stat.to}
                aria-label={`${stat.label}: ${stat.value}. ${stat.hint}`}
                className="group flex flex-col justify-between rounded-(--radius-md) border border-border bg-white p-(--space-24) no-underline transition-colors hover:border-brand"
              >
                <div className="flex items-start justify-between gap-(--space-16)">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">
                      {stat.label}
                    </p>
                    <p className="mt-(--space-8) text-3xl font-extrabold leading-none text-ink tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-(--radius-md) ${stat.iconClass}`}
                  >
                    <stat.icon size={22} aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-(--space-16) flex items-center gap-(--space-8) text-sm text-muted">
                  <span>{stat.hint}</span>
                  <IoIosArrowForward aria-hidden="true" className="ml-auto shrink-0 text-brand" />
                </p>
              </Link>
            ))}
          </section>

          <section
            aria-label="Needs attention"
            className="bg-white border border-border rounded-(--radius-md) mb-(--space-24)"
          >
            <div className="flex items-center justify-between gap-3 px-(--space-24) py-(--space-16) border-b border-border">
              <h2
                ref={attentionHeadingRef}
                tabIndex={-1}
                className="flex items-center gap-2 text-sm font-bold uppercase text-ink"
              >
                <IoIosAlert className="text-warning" aria-hidden="true" />
                Needs attention
              </h2>
              {attentionItems.length > 0 && (
                <span className="inline-flex items-center rounded-(--radius-pill) bg-warning-bg px-(--space-8) py-0.5 text-xs font-bold text-warning">
                  {attentionItems.length} item{attentionItems.length === 1 ? '' : 's'}
                </span>
              )}
            </div>

            {attentionItems.length === 0 ? (
              <p className="flex items-center gap-2 px-(--space-24) py-(--space-24) text-sm text-muted">
                <IoIosCheckmarkCircle className="text-success" aria-hidden="true" />
                All caught up. No items need attention.
              </p>
            ) : (
              <ul>
                {attentionItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 px-(--space-24) py-(--space-16) border-b border-border last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="max-w-[70ch] text-sm text-ink">
                      <span className="font-bold">{item.title} · </span>
                      {item.text}
                    </p>
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-4">
                      <Link
                        to={item.to}
                        className="inline-flex items-center gap-1 min-h-11 text-xs font-bold uppercase text-brand hover:text-brand-deep"
                      >
                        {item.action} <IoIosArrowForward aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        onClick={(event) => openResolve(item, event)}
                        className="inline-flex items-center justify-center min-h-11 px-3 rounded-(--radius-pill) border border-brand text-xs font-bold uppercase text-brand hover:bg-info-bg transition-colors"
                      >
                        Dismiss
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="pipeline-heading"
            className="bg-white border border-border rounded-(--radius-md) mb-(--space-24)"
          >
            <div className="flex flex-wrap items-start justify-between gap-(--space-16) px-(--space-24) py-(--space-16) border-b border-border">
              <div>
                <h2 id="pipeline-heading" className="text-sm font-bold uppercase text-ink">
                  Hiring pipeline
                </h2>
                <p className="text-sm text-muted mt-1">
                  {totalApplications
                    ? `${totalApplications} application${totalApplications === 1 ? '' : 's'} · ${applicationsThisWeek} this week`
                    : 'No applications yet'}
                </p>
              </div>
              {totalApplications > 0 && trend}
            </div>
            {totalApplications === 0 ? (
              <p className="px-(--space-24) py-(--space-24) text-sm text-muted">
                No applications yet. Stages fill in as applications arrive.
              </p>
            ) : (
              <>
                <ul>
                  {PIPELINE_STAGES.map((stage) => {
                    const stageCount = byStatus[stage] || 0
                    const pct = Math.round((stageCount / totalApplications) * 100)
                    return (
                      <li key={stage} className="border-b border-border last:border-b-0">
                        <Link
                          to={applicationsByStatus(stage)}
                          className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-(--space-16) px-(--space-24) py-(--space-14) no-underline transition-colors hover:bg-surface-muted"
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-bold text-ink">{stage}</span>
                            <span className="mt-1.5 block h-1.5 rounded-(--radius-pill) bg-surface-muted">
                              <span
                                className="block h-full rounded-(--radius-pill) bg-brand-soft"
                                style={{ width: `${pct}%` }}
                              />
                            </span>
                          </span>
                          <span className="whitespace-nowrap text-sm text-muted tabular-nums">
                            {stageCount} · {pct}%
                          </span>
                          <IoIosArrowForward aria-hidden="true" className="text-muted" />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-(--space-12) px-(--space-24) py-(--space-14) border-t border-border">
                  <p className="text-sm text-muted">
                    {rejectedCount ? `${rejectedCount} rejected` : 'No rejected applications'}
                  </p>
                  <Link
                    to="/admin/applications"
                    className="inline-flex items-center gap-1 min-h-11 text-xs font-bold uppercase text-brand hover:text-brand-deep"
                  >
                    View all applications <IoIosArrowForward aria-hidden="true" />
                  </Link>
                </div>
              </>
            )}
          </section>

          <div className="grid grid-cols-1 items-start gap-(--space-24) lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
            <section
              aria-labelledby="recent-heading"
              className="bg-white border border-border rounded-(--radius-md)"
            >
              <div className="flex items-center justify-between gap-3 px-(--space-24) py-(--space-16) border-b border-border">
                <h2 id="recent-heading" className="text-sm font-bold uppercase text-ink">
                  Recent applications
                </h2>
                <Link
                  to="/admin/applications"
                  className="inline-flex items-center min-h-11 text-xs font-bold uppercase text-brand hover:text-brand-deep"
                >
                  See all
                </Link>
              </div>
              {applications.length === 0 ? (
                <p className="px-(--space-24) py-(--space-24) text-sm text-muted">
                  No applications yet. Applications will appear here as soon as someone applies.
                </p>
              ) : (
                <ul>
                  {applications.slice(0, 5).map((application) => (
                    <li
                      key={application._id}
                      className="flex flex-col gap-2 px-(--space-24) py-(--space-16) border-b border-border last:border-b-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <Link
                        to={`/admin/applications/${application._id}`}
                        className="flex min-h-11 items-center gap-3 no-underline"
                      >
                        <span
                          aria-hidden="true"
                          className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-(--radius-pill) bg-info-bg text-xs font-extrabold text-info"
                        >
                          {initialsOf(
                            `${application.firstName || ''} ${application.lastName || ''}`
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold text-ink">
                            {application.firstName} {application.lastName}
                          </span>
                          <span className="block text-sm text-muted">{application.position}</span>
                        </span>
                      </Link>
                      <div className="flex flex-wrap items-center gap-4">
                        <span className={`status ${badgeForStatus(application.status)}`}>
                          {application.status}
                        </span>
                        <span className="inline-flex items-center gap-1 text-sm text-muted">
                          <IoIosTime aria-hidden="true" /> {relativeTime(application.createdAt)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              aria-labelledby="open-roles-heading"
              className="bg-white border border-border rounded-(--radius-md)"
            >
              <div className="flex items-center justify-between gap-3 px-(--space-24) py-(--space-16) border-b border-border">
                <h2 id="open-roles-heading" className="text-sm font-bold uppercase text-ink">
                  Open roles
                </h2>
                <Link
                  to="/admin/jobs"
                  className="inline-flex items-center min-h-11 text-xs font-bold uppercase text-brand hover:text-brand-deep"
                >
                  Manage jobs
                </Link>
              </div>
              {openRoles.length === 0 ? (
                <p className="px-(--space-24) py-(--space-24) text-sm text-muted">
                  No open roles right now.{' '}
                  <Link to="/admin/jobs" className="font-bold text-brand hover:text-brand-deep">
                    Post a job
                  </Link>{' '}
                  to start receiving applications.
                </p>
              ) : (
                <ul>
                  {openRoles.map((job) => {
                    const applicantCount = job.applicantCount || 0
                    return (
                      <li key={job._id} className="border-b border-border last:border-b-0">
                        <Link
                          to={`/admin/applications?job=${job._id}`}
                          className="flex min-h-11 items-center justify-between gap-3 px-(--space-24) py-(--space-14) no-underline transition-colors hover:bg-surface-muted"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-bold text-ink">
                              {job.title}
                            </span>
                            <span className="block truncate text-xs text-muted">
                              {job.department || job.location || 'No department set'}
                            </span>
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center rounded-(--radius-pill) px-(--space-8) py-0.5 text-xs font-bold ${
                              applicantCount ? 'bg-info-bg text-info' : 'bg-warning-bg text-warning'
                            }`}
                          >
                            {applicantsLabel(applicantCount)}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
              {openJobs.length > openRoles.length && (
                <div className="border-t border-border px-(--space-24) py-(--space-14)">
                  <Link
                    to="/admin/jobs"
                    className="inline-flex min-h-11 items-center gap-1 text-xs font-bold uppercase text-brand hover:text-brand-deep"
                  >
                    View all {openJobs.length} open roles{' '}
                    <IoIosArrowForward aria-hidden="true" />
                  </Link>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <dialog
        ref={resolveDialogRef}
        className="admin-modal"
        aria-labelledby="resolve-title"
        onClose={handleDialogClose}
      >
        <div className="admin-modal__head">
          <h2 id="resolve-title">Dismiss: {resolveTarget?.title ?? 'item'}</h2>
          <button
            type="button"
            className="admin-modal__close"
            onClick={closeResolve}
            aria-label="Close dismiss dialog"
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <p className="admin-modal__intro">
          Dismiss this reminder from your dashboard for this session. Nothing is saved to the
          server.
        </p>
        <div className="admin-modal__summary">{resolveTarget?.text}</div>
        <div className="admin-modal__actions mt-(--space-24)">
          <button
            type="button"
            className="admin-modal__btn admin-modal__btn--ghost"
            onClick={closeResolve}
          >
            Cancel
          </button>
          <button type="button" className="admin-modal__btn" onClick={handleResolve}>
            Dismiss reminder
          </button>
        </div>
      </dialog>
    </div>
  )
}
