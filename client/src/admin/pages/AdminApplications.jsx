import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  IoIosSearch,
  IoIosDownload,
  IoIosArrowForward,
  IoIosMail,
  IoIosPhonePortrait,
  IoIosTime,
  IoIosDocument,
  IoIosCheckmarkCircle,
} from 'react-icons/io'
import { Outlet, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../api.js'
import { SkeletonList } from '../../components/SkeletonList.jsx'
import { ResponsivePanel } from '../../components/ResponsivePanel.jsx'
import { notify } from '../../utils/notify.js'
import {
  ApplicationTimeline,
  badgeForStatus,
  nextApplicationStage,
} from '../applications-components/ApplicationTimeline'
import { FaMinimize } from "react-icons/fa6";
import { FaHandPaper } from "react-icons/fa";
import { FaExpandAlt } from "react-icons/fa";




const statuses = [
  'All',
  'New',
  'In review',
  'Interview',
  'Background checking',
  'Requirements',
  'Offer',
  'Hired',
  'Rejected',
]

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
  application.name || `${application.firstName || ''} ${application.lastName || ''}`.trim()

const applicantKeyOf = (application) => {
  if (application.user) return `user:${application.user}`
  const email = String(application.email || '').trim().toLowerCase()
  if (email) return `email:${email}`
  return `app:${application._id}`
}

const applicationName = (application) =>
  application?.name || `${application?.firstName || ''} ${application?.lastName || ''}`.trim()

const formatRemarksDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-PH', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export const ApplicationRemarks = ({ application, floating = false }) => {
  const [text, setText] = useState('')
  const [savedText, setSavedText] = useState('')
  const [byName, setByName] = useState('')
  const [updatedAt, setUpdatedAt] = useState(null)
  const [loadState, setLoadState] = useState('idle')
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [position, setPosition] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const windowRef = useRef(null)
  const dragRef = useRef(null)

  const setClampedPosition = (left, top) => {
    const bounds = windowRef.current?.getBoundingClientRect()
    if (!bounds) return
    setPosition({
      left: Math.max(0, Math.min(left, window.innerWidth - bounds.width)),
      top: Math.max(0, Math.min(top, window.innerHeight - bounds.height)),
    })
  }

  const startMove = (event) => {
    if (!floating || event.button !== 0 || !windowRef.current) return
    const bounds = windowRef.current.getBoundingClientRect()
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - bounds.left,
      offsetY: event.clientY - bounds.top,
    }
    setDragging(true)
  }

  const moveWindow = (event) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    setClampedPosition(event.clientX - drag.offsetX, event.clientY - drag.offsetY)
  }

  const finishMove = (event) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
    setDragging(false)
  }

  const moveByKeyboard = (event) => {
    if (!floating || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    const bounds = windowRef.current?.getBoundingClientRect()
    if (!bounds) return
    const step = Number.parseFloat(
      window.getComputedStyle(document.documentElement).getPropertyValue('--space-16')
    )
    if (!Number.isFinite(step)) return

    event.preventDefault()
    const current = position || { left: bounds.left, top: bounds.top }
    const distance = event.shiftKey ? step * 2 : step
    const offsets = {
      ArrowLeft: [-distance, 0],
      ArrowRight: [distance, 0],
      ArrowUp: [0, -distance],
      ArrowDown: [0, distance],
    }
    const [dx, dy] = offsets[event.key]
    setClampedPosition(current.left + dx, current.top + dy)
  }

  useEffect(() => {
    if (!floating || minimized || !position) return
    const bounds = windowRef.current?.getBoundingClientRect()
    if (!bounds) return
    const left = Math.max(0, Math.min(position.left, window.innerWidth - bounds.width))
    const top = Math.max(0, Math.min(position.top, window.innerHeight - bounds.height))
    if (left !== position.left || top !== position.top) setPosition({ left, top })
  }, [floating, minimized, position])

  useEffect(() => {
    if (!application?._id) return undefined
    let active = true
    setLoadState('loading')
    setLoadError('')
    setText('')
    setSavedText('')
    setByName('')
    setUpdatedAt(null)

    api.getApplicationRemarks(application._id)
      .then((data) => {
        if (!active) return
        setText(data.text || '')
        setSavedText(data.text || '')
        setByName(data.byName || '')
        setUpdatedAt(data.updatedAt || null)
        setLoadState('ready')
      })
      .catch((requestError) => {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
      })

    return () => {
      active = false
    }
  }, [application?._id, loadAttempt])

  const saveRemarks = async (event) => {
    event.preventDefault()
    if (!application?._id) return
    setSaving(true)
    setSaveError('')
    try {
      const data = await api.updateApplicationRemarks(application._id, text)
      setText(data.text || '')
      setSavedText(data.text || '')
      setByName(data.byName || '')
      setUpdatedAt(data.updatedAt || null)
    } catch (requestError) {
      setSaveError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  if (!application?._id) return null

  return (
    <section
      ref={windowRef}
      className={`admin-remarks${floating ? ' admin-remarks--floating' : ''}${dragging ? ' is-dragging' : ''}${minimized ? ' is-minimized' : ''}`}
      style={floating && position ? { left: position.left, top: position.top, right: 'auto', bottom: 'auto' } : undefined}
      role="region"
      aria-labelledby="application-remarks-title"
    >
      <div className="admin-remarks__head">
        <div className='flex items-center justify-evenly gap-15'>
          <h2 id="application-remarks-title" className="admin-remarks__title">Application remarks</h2>
          {floating && (
          <div className="admin-remarks__controls">
            <button
              type="button"
              className="admin-remarks__move"
              aria-label="Move remarks window. Use arrow keys to reposition."
              title="Drag or use arrow keys to move this window"
              onPointerDown={startMove}
              onPointerMove={moveWindow}
              onPointerUp={finishMove}
              onPointerCancel={finishMove}
              onLostPointerCapture={finishMove}
              onKeyDown={moveByKeyboard}
            >
              <FaHandPaper />
            </button>
            <button
              type="button"
              className="admin-remarks__minimize"
              aria-label={minimized ? 'Restore remarks window' : 'Minimize remarks window'}
              aria-expanded={!minimized}
              aria-controls={!minimized ? 'application-remarks-content' : undefined}
              title={minimized ? 'Restore remarks window' : 'Minimize remarks window'}
              onClick={() => setMinimized((value) => !value)}
            >
              {minimized ? <FaExpandAlt /> : <FaMinimize />}
            </button>
          </div>
        )}
        </div>
      </div>
      {!minimized && (
        <div id="application-remarks-content">
      <p className="admin-remarks__applicant">
        {applicationName(application) || 'Application'}
        {application.position ? ` · ${application.position}` : ''}
      </p>
      {loadState === 'loading' && (
        <p className="admin-remarks__message" role="status">Loading remarks…</p>
      )}
      {loadState === 'error' && (
        <div className="admin-remarks__message" role="alert">
          <p>Remarks could not be loaded. {loadError}</p>
          <button
            type="button"
            className="admin-remarks__retry"
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {loadState === 'ready' && (
        <form className="admin-remarks__form" onSubmit={saveRemarks}>
          <label htmlFor="application-remarks-text">Notes for this application</label>
          <textarea
            id="application-remarks-text"
            value={text}
            maxLength={2000}
            onChange={(event) => setText(event.target.value)}
            placeholder="Add an internal note for other HR staff."
          />
          <p className="admin-remarks__hint">
            {updatedAt
              ? `Last saved${byName ? ` by ${byName}` : ''} · ${formatRemarksDate(updatedAt)}`
              : 'No remarks saved yet.'}
          </p>
          {saveError && <p className="admin-remarks__error" role="alert">{saveError}</p>}
          <button
            type="submit"
            className="admin-remarks__save"
            disabled={saving || text === savedText}
          >
            {saving ? 'Saving…' : 'Save remarks'}
          </button>
        </form>
      )}
        </div>
      )}
    </section>
  )
}

export const AdminApplications = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [counts, setCounts] = useState({ total: 0, new: 0, interview: 0 })
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [jobs, setJobs] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  // Dashboard cards deep-link here with ?status= and ?job= so one click opens
  // the matching list instead of every application.
  const initialStatus = searchParams.get('status')
  const [statusFilter, setStatusFilter] = useState(
    statuses.includes(initialStatus) ? initialStatus : 'All'
  )
  const [jobFilter, setJobFilter] = useState(searchParams.get('job') || 'All jobs')
  const [selectedId, setSelectedId] = useState(null)
  // Below 1024px the details open as a sheet; this tracks whether it is shown.
  const [panelOpen, setPanelOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [proceedBusy, setProceedBusy] = useState(false)


  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const syncFilterParam = (key, value, emptyValue) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (!value || value === emptyValue) next.delete(key)
        else next.set(key, value)
        return next
      },
      { replace: true }
    )
  }

  const changeStatusFilter = (value) => {
    setStatusFilter(value)
    setPage(1)
    syncFilterParam('status', value, 'All')
  }

  const changeJobFilter = (value) => {
    setJobFilter(value)
    setPage(1)
    syncFilterParam('job', value, 'All jobs')
  }

  useEffect(() => {
    let active = true
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', '50')
    if (debouncedSearch) params.set('q', debouncedSearch)
    if (statusFilter !== 'All') params.set('status', statusFilter)
    if (jobFilter !== 'All jobs') params.set('job', jobFilter)
    const query = params.toString()

    setLoadState('loading')
    const loadApplications = async () => {
      try {
        const [data, jobData] = await Promise.all([
          api.listApplications(query ? `?${query}` : ''),
          api.listJobs(),
        ])
        if (!active) return
        const applicationItems = data.applications || data.items || []
        const rawCounts = data.counts || {}
        setItems(applicationItems)
        setTotal(data.total ?? applicationItems.length)
        setPages(data.pages ?? 1)
        setCounts({
          total: rawCounts.All ?? rawCounts.total ?? applicationItems.length,
          new: rawCounts.New ?? rawCounts.new ?? 0,
          interview: rawCounts.Interview ?? rawCounts.interview ?? 0,
          ...rawCounts,
        })
        setJobs(jobData)
        setLoadState('ready')
      } catch (requestError) {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
      }
    }
    loadApplications()
    return () => {
      active = false
    }
  }, [reloadKey, debouncedSearch, statusFilter, jobFilter, page])

  const jobOptions = useMemo(() => {
    const options = new Map(jobs.map((job) => [job._id, job.title]))
    items.forEach((application) => {
      if (application.job && !options.has(application.job)) {
        options.set(application.job, application.position || 'Previous job')
      }
    })
    return [...options.entries()]
  }, [jobs, items])

  // Group applications by the same applicant so multiple roles don't repeat the
  // same person in the list. Actions still apply to one role at a time.
  const groups = useMemo(() => {
    const byKey = new Map()
    for (const application of items) {
      const key = applicantKeyOf(application)
      const current = byKey.get(key)
      if (!current) {
        byKey.set(key, {
          key,
          name: nameOf(application),
          email: application.email,
          applications: [application],
          latest: application,
        })
      } else {
        current.applications.push(application)
        if (new Date(application.createdAt) > new Date(current.latest.createdAt)) {
          current.latest = application
        }
      }
    }

    return [...byKey.values()].map((group) => {
      const applications = [...group.applications].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      )
      const statuses = [...new Set(applications.map((item) => item.status))]
      return {
        ...group,
        applications,
        latest: applications[0],
        statuses,
        positionSummary:
          applications.length === 1
            ? applications[0].position || '—'
            : applications.map((item) => item.position || 'Role').join(', '),
      }
    })
  }, [items])

  const selectedGroup = groups.find((group) => group.key === selectedId) ?? null
  const [activeApplicationId, setActiveApplicationId] = useState(null)

  // Close the panel when the last role of the selected applicant is deleted.
  useEffect(() => {
    if (selectedId && !groups.some((group) => group.key === selectedId)) {
      setSelectedId(null)
      setPanelOpen(false)
    }
  }, [groups, selectedId])

  useEffect(() => {
    if (!selectedGroup) {
      setActiveApplicationId(null)
      return
    }
    setActiveApplicationId((current) =>
      selectedGroup.applications.some((item) => item._id === current)
        ? current
        : selectedGroup.applications[0]?._id ?? null
    )
  }, [selectedGroup])

  const selected =
    selectedGroup?.applications.find((application) => application._id === activeApplicationId) ??
    selectedGroup?.latest ??
    null

  const countsWithStatus = (current, from, to) => {
    if (!current.byStatus || from === to) return current
    return {
      ...current,
      new: to === 'New' ? current.new + 1 : from === 'New' ? Math.max(0, current.new - 1) : current.new,
      byStatus: {
        ...current.byStatus,
        [from]: Math.max(0, (current.byStatus[from] ?? 0) - 1),
        [to]: (current.byStatus[to] ?? 0) + 1,
      },
    }
  }

  // Opening a role is the start of HR review, so it leaves "New".
  const markInReview = async (application) => {
    if (!application || application.status !== 'New') return
    try {
      const data = await api.markApplicationInReview(application._id)
      setItems((current) =>
        current.map((item) => (item._id === data._id ? data : item))
      )
      setCounts((current) => countsWithStatus(current, 'New', data.status))
    } catch (requestError) {
      setMessage(requestError.message)
    }
  }

  const selectGroup = (group) => {
    setSelectedId(group.key)
    setPanelOpen(true)
    setMessage('')
    const firstNew = group.applications.find((application) => application.status === 'New')
    setActiveApplicationId(firstNew?._id || group.applications[0]?._id || null)
    markInReview(firstNew)
  }

  const selectRole = (application) => {
    setActiveApplicationId(application._id)
    setMessage('')
    markInReview(application)
  }

  const proceedSelected = async () => {
    if (!selected) return
    setProceedBusy(true)
    setMessage('')
    try {
      const data = await api.proceedApplication(selected._id)
      setItems((current) => current.map((item) => (item._id === data._id ? data : item)))
      setCounts((current) => countsWithStatus(current, selected.status, data.status))
      setMessage(`Moved to ${data.status}.`)
      notify('success', 'Application moved', `${nameOf(data)} is now at the ${data.status} stage.`)
    } catch (requestError) {
      setMessage(requestError.message)
      notify('error', 'Could not move application', requestError.message)
    } finally {
      setProceedBusy(false)
    }
  }

  const deleteApplication = async (application) => {
    if (!application) return
    setBusy(true)
    setMessage('')
    try {
      await api.deleteApplication(application._id)
      setItems((current) => current.filter((item) => item._id !== application._id))
      setCounts((current) => {
        const status = application.status
        return {
          ...current,
          total: Math.max(0, current.total - 1),
          new: status === 'New' ? Math.max(0, current.new - 1) : current.new,
          interview: status === 'Interview' ? Math.max(0, current.interview - 1) : current.interview,
          byStatus: current.byStatus
            ? { ...current.byStatus, [status]: Math.max(0, (current.byStatus[status] || 0) - 1) }
            : current.byStatus,
        }
      })
      setMessage('Application deleted.')
      notify('success', 'Application deleted', `${nameOf(application)} was removed from the list.`)
    } catch (requestError) {
      setMessage(requestError.message)
      notify('error', 'Could not delete application', requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const downloadResume = async () => {
    if (!selected) return
    setMessage('')
    try {
      await api.downloadResume(selected._id)
    } catch (requestError) {
      setMessage(requestError.message)
      notify('error', 'Download failed', requestError.message)
    }
  }

  if (id) return <Outlet />

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-brand">
          Applications
        </h1>
        <p className="text-sm text-muted mt-1">
          {counts.total} total · {counts.new} new · {counts.interview} interviews scheduled
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <IoIosSearch
            size={18}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
            aria-label="Search by name or email"
            className="w-full min-h-11 pl-10 pr-4 text-sm border border-field-border rounded-sm bg-white outline-none focus-visible:outline-3 focus-visible:outline-brand focus-visible:outline-offset-2"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) => changeStatusFilter(event.target.value)}
          className="min-h-11 px-3 text-sm border border-field-border rounded-sm bg-white outline-none focus-visible:outline-3 focus-visible:outline-brand focus-visible:outline-offset-2"
        >
          {statuses.map((status) => (
            <option key={status} value={status}>{status === 'All' ? 'All statuses' : status}</option>
          ))}
        </select>
        <select
          aria-label="Filter by job"
          value={jobFilter}
          onChange={(event) => changeJobFilter(event.target.value)}
          className="min-h-11 px-3 text-sm border border-field-border rounded-sm bg-white outline-none focus-visible:outline-3 focus-visible:outline-brand focus-visible:outline-offset-2"
        >
          <option value="All jobs">All jobs</option>
          {jobFilter !== 'All jobs' &&
            !jobOptions.some(([jobId]) => jobId === jobFilter) && (
              <option value={jobFilter}>Selected job</option>
            )}
          {jobOptions.map(([jobId, title]) => (
            <option key={jobId} value={jobId}>{title}</option>
          ))}
        </select>
      </div>

      {loadState === 'error' && (
        <div role="alert" className="mb-6 flex flex-wrap items-center gap-4">
          <p className="text-sm text-danger">
            We could not load applications. {loadError} Please try again.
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

      <div className="grid grid-cols-1 lg:grid-cols-[1.7fr_1fr] gap-6 items-start">
        <div className="bg-white border border-border rounded-md">
          <div className="hidden md:grid grid-cols-[1.5fr_1fr_0.9fr_auto] gap-4 px-5 py-3 border-b border-border text-xs font-bold uppercase text-muted">
            <span>Applicant</span>
            <span>Job</span>
            <span className="text-center">Status</span>
            <span className="text-right">Received</span>
          </div>
          {loadState === 'loading' ? (
            <SkeletonList rows={6} label="Loading applications…" />
          ) : loadState === 'ready' && items.length === 0 ? (
            <p className="px-5 py-8 text-sm text-muted">
              No applications match these filters.
            </p>
          ) : (
              <ul>
                {groups.map((group) => (
                  <li key={group.key}>
                    <button
                      type="button"
                      onClick={() => selectGroup(group)}
                      aria-current={group.key === selectedId ? 'true' : undefined}
                      className={`block w-full text-left no-underline md:grid md:grid-cols-[1.5fr_1fr_0.9fr_auto] md:items-center md:gap-4 px-5 py-4 md:py-3.5 border-b border-border last:border-b-0 transition-colors ${
                        group.key === selectedId
                          ? 'bg-info-bg border-l-4 border-l-brand pl-4'
                          : 'hover:bg-surface-muted'
                      }`}
                    >
                      <div className="mb-2 md:mb-0 flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-(--radius-pill) bg-info-bg text-xs font-extrabold text-info"
                        >
                          {initialsOf(group.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold text-ink">{group.name}</span>
                          <span className="block text-xs text-muted truncate">{group.email}</span>
                        </span>
                      </div>
                      <p className="text-sm text-muted md:truncate">
                        {group.positionSummary}
                        {group.applications.length > 1 && (
                          <span className="block text-xs text-muted">
                            {group.applications.length} roles applied
                          </span>
                        )}
                      </p>
                      <div className="mt-2 md:mt-0 md:text-center">
                        {group.statuses.length === 1 ? (
                          <span className={`status ${badgeForStatus(group.statuses[0])}`}>
                            {group.statuses[0]}
                          </span>
                        ) : (
                          <div className="inline-flex flex-wrap gap-1 md:justify-center">
                            {group.statuses.map((status) => (
                              <span key={status} className={`status ${badgeForStatus(status)}`}>
                                {status}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="text-sm text-muted mt-1 md:mt-0 md:text-right md:whitespace-nowrap">
                        {formatDate(group.latest.createdAt)}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          {loadState === 'ready' && pages > 1 && (
            <nav aria-label="Application pages" className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
              <span className="text-sm text-muted">
                Page {page} of {pages} · {total} applications
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="min-h-11 rounded-(--radius-pill) border border-border px-4 text-sm font-semibold text-ink disabled:opacity-50"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-(--radius-pill) border border-border px-4 text-sm font-semibold text-ink disabled:opacity-50"
                  onClick={() => setPage((current) => Math.min(pages, current + 1))}
                  disabled={page >= pages}
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </div>

        <ResponsivePanel
            open={panelOpen && Boolean(selected)}
            onClose={() => setPanelOpen(false)}
            title="Application details"
            className="bg-white border border-border rounded-md p-5 lg:sticky lg:top-(--space-24)"
          >
          {selected && selectedGroup ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-(--radius-pill) bg-info-bg text-sm font-extrabold text-info"
                >
                  {initialsOf(nameOf(selected))}
                </span>
                <div>
                  <h2 className="text-lg font-bold text-ink">{nameOf(selected)}</h2>
                  <p className="text-sm text-muted mt-0.5">
                    {selectedGroup.applications.length > 1
                      ? `Applied for ${selectedGroup.applications.length} roles`
                      : `Applied for ${selected.position}`}
                  </p>
                </div>
              </div>
              <span className={`status ${badgeForStatus(selected.status)}`}>{selected.status}</span>
            </div>

            {selectedGroup.applications.length > 1 && (
              <div className="mt-5">
                <p className="text-xs font-bold uppercase text-muted mb-2">Roles applied for</p>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Roles applied for">
                  {selectedGroup.applications.map((application) => (
                    <button
                      key={application._id}
                      type="button"
                      onClick={() => selectRole(application)}
                      aria-pressed={application._id === selected._id}
                      className={`inline-flex min-h-11 items-center gap-2 px-3 rounded-(--radius-pill) border text-xs font-bold transition-colors ${
                        application._id === selected._id
                          ? 'bg-info-bg border-brand text-brand'
                          : 'bg-white border-border text-ink hover:bg-surface-muted'
                      }`}
                    >
                      <span>{application.position || 'Role'}</span>
                      <span className={`status ${badgeForStatus(application.status)}`}>{application.status}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="inline-flex items-center gap-2 text-muted">
                  <IoIosMail aria-hidden="true" /> Email
                </dt>
                <dd className="text-ink font-medium break-all text-right">{selected.email}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="inline-flex items-center gap-2 text-muted">
                  <IoIosPhonePortrait aria-hidden="true" /> Mobile
                </dt>
                <dd className="text-ink font-medium">{selected.phone || '—'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="inline-flex items-center gap-2 text-muted">
                  <IoIosTime aria-hidden="true" /> Received
                </dt>
                <dd className="text-ink font-medium text-right">{formatDate(selected.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="inline-flex items-center gap-2 text-muted">
                  <IoIosCheckmarkCircle aria-hidden="true" /> Privacy notice
                </dt>
                <dd className="text-ink font-medium text-right">{selected.consentGivenAt ? formatDate(selected.consentGivenAt) : 'Not recorded'}</dd>
              </div>
            </dl>

            {selected.note && (
              <div className="mt-5">
                <p className="text-xs font-bold uppercase text-muted mb-2">Applicant note</p>
                <p className="text-sm text-ink leading-relaxed max-w-[70ch] border-l-4 border-info bg-info-bg px-4 py-3 rounded-r-sm">
                  {selected.note}
                </p>
              </div>
            )}

            <ApplicationRemarks application={selected} />

            <div className="mt-5 pt-5 border-t border-border">
              <p className="text-xs font-bold uppercase text-muted mb-3">Progress</p>
              <ApplicationTimeline status={selected.status} />
              {message && (
                <div role="status" className="mt-3 text-xs text-muted">{message}</div>
              )}
              {nextApplicationStage(selected.status) && (
                <button
                  type="button"
                  onClick={proceedSelected}
                  disabled={proceedBusy || busy}
                  className="mt-3 w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-brand text-white text-xs font-bold uppercase tracking-wide hover:bg-brand-deep transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <IoIosArrowForward aria-hidden="true" />
                  {proceedBusy
                    ? 'Moving…'
                    : `Proceed to ${nextApplicationStage(selected.status)}`}
                </button>
              )}
            </div>

            {(selected.resume || selected.additionalFiles?.length > 0) && (
              <div className="mt-5 pt-5 border-t border-border">
                <p className="text-xs font-bold uppercase text-muted mb-2">Documents</p>
                {selected.resume && (
                  <div className="flex items-center gap-3 rounded-sm border border-border p-3">
                    <IoIosDocument size={22} className="text-brand shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink truncate">
                        {selected.resumeName || 'Résumé'}
                      </p>
                      <p className="text-xs text-muted">Résumé</p>
                    </div>
                  </div>
                )}
                {(selected.additionalFiles || []).map((fileId, index) => (
                  <div key={fileId} className="flex items-center gap-3 rounded-sm border border-border p-3 mt-2">
                    <IoIosDocument size={22} className="text-brand shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink truncate">
                        {selected.additionalFileNames?.[index] || `Attachment ${index + 1}`}
                      </p>
                      <p className="text-xs text-muted">Attachment {index + 1}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 pt-5 border-t border-border space-y-4">
              <button
                type="button"
                onClick={downloadResume}
                disabled={!selected.resume || busy}
                className="w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-brand text-white text-xs font-bold uppercase tracking-wide hover:bg-brand-deep transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <IoIosDownload aria-hidden="true" /> Download résumé
              </button>
              <button
                type="button"
                onClick={() => navigate(`/admin/applications/${selected._id}`)}
                className="w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-(--radius-pill) border border-brand text-xs font-bold uppercase tracking-wide text-brand hover:bg-info-bg"
              >
                Show details <IoIosArrowForward aria-hidden="true" />
              </button>
            </div>
          </>
          ) : (
            <p className="text-sm text-muted">
              Select an application to view its details and credentials.
            </p>
          )}
        </ResponsivePanel>
      </div>
    </div>
  )
}
