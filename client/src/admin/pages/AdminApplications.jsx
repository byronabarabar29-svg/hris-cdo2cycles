import React, { useEffect, useMemo, useState } from 'react'
import {
  IoIosSearch,
  IoIosDownload,
  IoIosArrowForward,
  IoIosMail,
  IoIosPhonePortrait,
  IoIosTime,
  IoIosDocument,
  IoIosUndo,
} from 'react-icons/io'
import { Outlet, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api.js'
import { SkeletonList } from '../../components/SkeletonList.jsx'
import { ResponsivePanel } from '../../components/ResponsivePanel.jsx'
import { notify } from '../../utils/notify.js'
import {
  ApplicationTimeline,
  badgeForStatus,
} from '../applications-components/ApplicationTimeline'

const statuses = ['All', 'New', 'In review', 'Interview', 'Offer', 'Hired', 'Rejected']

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

export const AdminApplications = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [counts, setCounts] = useState({ total: 0, new: 0, interview: 0 })
  const [jobs, setJobs] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [jobFilter, setJobFilter] = useState('All jobs')
  const [selectedId, setSelectedId] = useState(null)
  // Below 1024px the details open as a sheet; this tracks whether it is shown.
  const [panelOpen, setPanelOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [undo, setUndo] = useState(null)


  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams()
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
        setItems(data.items)
        setCounts(data.counts)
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
  }, [reloadKey, debouncedSearch, statusFilter, jobFilter])

  const jobOptions = useMemo(() => {
    const options = new Map(jobs.map((job) => [job._id, job.title]))
    items.forEach((application) => {
      if (application.job && !options.has(application.job)) {
        options.set(application.job, application.position || 'Previous job')
      }
    })
    return [...options.entries()]
  }, [jobs, items])

  const selected = items.find((application) => application._id === selectedId) ?? null

  const replaceItem = (updated) =>
    setItems((current) => current.map((item) => (item._id === updated._id ? updated : item)))

  const changeStatus = async (application, nextStatus) => {
    if (!application || nextStatus === application.status) return
    setBusy(true)
    setMessage('')
    try {
      const updated = await api.updateApplication(application._id, {
        status: nextStatus,
        note: '',
      })
      replaceItem(updated)
      setUndo({ id: application._id, status: application.status })
      setMessage(`Status changed to ${nextStatus}.`)
      notify('success', 'Status updated', `${nameOf(application)} is now ${nextStatus}.`)
    } catch (requestError) {
      setMessage(requestError.message)
      notify('error', 'Status update failed', requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const undoStatus = async () => {
    if (!undo) return
    setBusy(true)
    setMessage('')
    try {
      const updated = await api.updateApplication(undo.id, {
        status: undo.status,
        note: '',
      })
      replaceItem(updated)
      setMessage(`Status restored to ${undo.status}.`)
      setUndo(null)
      notify('success', 'Status restored', `The application is back to ${undo.status}.`)
    } catch (requestError) {
      setMessage(requestError.message)
      notify('error', 'Could not restore status', requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteApplication = async (application) => {
    if (!application) return
    setBusy(true)
    setMessage('')
    try {
      await api.deleteApplication(application._id)
      setItems((current) => current.filter((item) => item._id !== application._id))
      if (selectedId === application._id) setSelectedId(null)
      setUndo(null)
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
          Applications
        </h1>
        <p className="text-sm text-(--muted) mt-1">
          {counts.total} total · {counts.new} new · {counts.interview} interviews scheduled
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <IoIosSearch
            size={18}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-(--muted) pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name or email"
            aria-label="Search by name or email"
            className="w-full min-h-11 pl-10 pr-4 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          className="min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
        >
          {statuses.map((status) => (
            <option key={status} value={status}>{status === 'All' ? 'All statuses' : status}</option>
          ))}
        </select>
        <select
          aria-label="Filter by job"
          value={jobFilter}
          onChange={(event) => setJobFilter(event.target.value)}
          className="min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
        >
          <option value="All jobs">All jobs</option>
          {jobOptions.map(([jobId, title]) => (
            <option key={jobId} value={jobId}>{title}</option>
          ))}
        </select>
      </div>

      {loadState === 'error' && (
        <div role="alert" className="mb-6 flex flex-wrap items-center gap-4">
          <p className="text-sm text-(--danger)">
            We could not load applications. {loadError} Please try again.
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

      <div className="grid grid-cols-1 lg:grid-cols-[1.7fr_1fr] gap-6 items-start">
        <div className="bg-white border border-(--border) rounded-(--radius-md)">
          <div className="hidden md:grid grid-cols-[1.5fr_1fr_0.9fr_auto] gap-4 px-5 py-3 border-b border-(--border) text-xs font-bold uppercase text-(--muted)">
            <span>Applicant</span>
            <span>Job</span>
            <span className="text-center">Status</span>
            <span className="text-right">Received</span>
          </div>
          {loadState === 'loading' ? (
            <SkeletonList rows={6} label="Loading applications…" />
          ) : loadState === 'ready' && items.length === 0 ? (
            <p className="px-5 py-8 text-sm text-(--muted)">
              No applications match these filters.
            </p>
          ) : (
            <ul>
              {items.map((application) => (
                <li key={application._id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(application._id)
                      setPanelOpen(true)
                      setMessage('')
                      setUndo(null)
                    }}
                    aria-current={application._id === selected?._id ? 'true' : undefined}
                    className={`block w-full text-left no-underline md:grid md:grid-cols-[1.5fr_1fr_0.9fr_auto] md:items-center md:gap-4 px-5 py-4 md:py-3.5 border-b border-(--border) last:border-b-0 transition-colors ${
                      application._id === selected?._id
                        ? 'bg-(--info-bg) border-l-4 border-l-(--brand) pl-4'
                        : 'hover:bg-(--surface-muted)'
                    }`}
                  >
                    <div className="mb-2 md:mb-0 flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-xs font-extrabold text-(--info)"
                      >
                        {initialsOf(nameOf(application))}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold text-(--ink)">{nameOf(application)}</span>
                        <span className="block text-xs text-(--muted) truncate">{application.email}</span>
                      </span>
                    </div>
                    <p className="text-sm text-(--muted) md:truncate">{application.position}</p>
                    <div className="mt-2 md:mt-0 md:text-center">
                      <span className={`status ${badgeForStatus(application.status)}`}>
                        {application.status}
                      </span>
                    </div>
                    <p className="text-sm text-(--muted) mt-1 md:mt-0 md:text-right md:whitespace-nowrap">
                      {formatDate(application.createdAt)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <ResponsivePanel
            open={panelOpen && Boolean(selected)}
            onClose={() => setPanelOpen(false)}
            title="Application details"
            className="bg-white border border-(--border) rounded-(--radius-md) p-5 lg:sticky lg:top-(--space-24)"
          >
          {selected ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-sm font-extrabold text-(--info)"
                >
                  {initialsOf(nameOf(selected))}
                </span>
                <div>
                  <h2 className="text-lg font-bold text-(--ink)">{nameOf(selected)}</h2>
                  <p className="text-sm text-(--muted) mt-0.5">Applied for {selected.position}</p>
                </div>
              </div>
              <span className={`status ${badgeForStatus(selected.status)}`}>{selected.status}</span>
            </div>

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="inline-flex items-center gap-2 text-(--muted)">
                  <IoIosMail aria-hidden="true" /> Email
                </dt>
                <dd className="text-(--ink) font-medium break-all text-right">{selected.email}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="inline-flex items-center gap-2 text-(--muted)">
                  <IoIosPhonePortrait aria-hidden="true" /> Mobile
                </dt>
                <dd className="text-(--ink) font-medium">{selected.phone || '—'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="inline-flex items-center gap-2 text-(--muted)">
                  <IoIosTime aria-hidden="true" /> Received
                </dt>
                <dd className="text-(--ink) font-medium text-right">{formatDate(selected.createdAt)}</dd>
              </div>
            </dl>

            {selected.note && (
              <div className="mt-5">
                <p className="text-xs font-bold uppercase text-(--muted) mb-2">Applicant note</p>
                <p className="text-sm text-(--ink) leading-relaxed max-w-[70ch] border-l-4 border-(--info) bg-(--info-bg) px-4 py-3 rounded-r-(--radius-sm)">
                  {selected.note}
                </p>
              </div>
            )}

            <div className="mt-5 pt-5 border-t border-(--border)">
              <p className="text-xs font-bold uppercase text-(--muted) mb-3">Progress</p>
              <ApplicationTimeline status={selected.status} />
            </div>

            {(selected.resume || selected.additionalFiles?.length > 0) && (
              <div className="mt-5 pt-5 border-t border-(--border)">
                <p className="text-xs font-bold uppercase text-(--muted) mb-2">Documents</p>
                {selected.resume && (
                  <div className="flex items-center gap-3 rounded-(--radius-sm) border border-(--border) p-3">
                    <IoIosDocument size={22} className="text-(--brand) shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-(--ink) truncate">{selected.resume}</p>
                      <p className="text-xs text-(--muted)">Résumé</p>
                    </div>
                  </div>
                )}
                {(selected.additionalFiles || []).map((filename, index) => (
                  <div key={filename} className="flex items-center gap-3 rounded-(--radius-sm) border border-(--border) p-3 mt-2">
                    <IoIosDocument size={22} className="text-(--brand) shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-(--ink) truncate">{filename}</p>
                      <p className="text-xs text-(--muted)">Attachment {index + 1}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 pt-5 border-t border-(--border) space-y-4">
              <div>
                <label htmlFor="detail-status" className="block text-xs font-bold uppercase text-(--muted) mb-2">
                  Status
                </label>
                <select
                  id="detail-status"
                  value={selected.status}
                  disabled={busy}
                  onChange={(event) => changeStatus(selected, event.target.value)}
                  className="w-full min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2 disabled:opacity-50"
                >
                  {statuses.filter((status) => status !== 'All').map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
                {message && (
                  <div role="status" className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-(--muted)">
                    <span>{message}</span>
                    {undo && undo.id === selected._id && (
                      <button
                        type="button"
                        onClick={undoStatus}
                        className="inline-flex items-center gap-1 min-h-11 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
                      >
                        <IoIosUndo aria-hidden="true" /> Undo
                      </button>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={downloadResume}
                disabled={!selected.resume || busy}
                className="w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <IoIosDownload aria-hidden="true" /> Download résumé
              </button>
              <button
                type="button"
                onClick={() => navigate(`/admin/applications/${selected._id}`)}
                className="w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase tracking-wide text-(--brand) hover:bg-(--info-bg)"
              >
                Show details <IoIosArrowForward aria-hidden="true" />
              </button>
            </div>
          </>
          ) : (
            <p className="text-sm text-(--muted)">
              Select an application to view its details and credentials.
            </p>
          )}
        </ResponsivePanel>
      </div>
    </div>
  )
}
