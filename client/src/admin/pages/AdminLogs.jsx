import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { IoIosArrowBack, IoIosArrowForward, IoIosSearch } from 'react-icons/io'
import { api } from '../../api.js'
import { SkeletonList } from '../../components/SkeletonList.jsx'
import { badgeForStatus } from '../applications-components/ApplicationTimeline'

// One page holds whole applicants (each with all their changes), not single changes.
const PAGE_SIZE = 25
// Mirrors the server enum in server/src/models/Application.js.
const STATUS_OPTIONS = [
  'New',
  'In review',
  'Interview',
  'Background checking',
  'Requirements',
  'Offer',
  'Hired',
  'Rejected',
]

const formatDateTime = (value) =>
  value
    ? new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(value))
    : '—'

const changesLabel = (count) => `${count} change${count === 1 ? '' : 's'}`
const applicantsLabel = (count) => `${count} applicant${count === 1 ? '' : 's'}`

const Cell = ({ label, children }) => (
  <div>
    <span className="mb-0.5 block text-xs font-bold uppercase text-(--muted) md:hidden">
      {label}
    </span>
    {children}
  </div>
)

export const AdminLogs = () => {
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [totalChanges, setTotalChanges] = useState(0)
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
    if (debouncedSearch) params.set('q', debouncedSearch)
    if (statusFilter !== 'All') params.set('status', statusFilter)

    setLoadState('loading')
    const loadLogs = async () => {
      try {
        const data = await api.listLogs(`?${params.toString()}`)
        if (!active) return
        setItems(data.items || [])
        setTotal(data.total || 0)
        setTotalChanges(data.totalChanges || 0)
        setPages(data.pages || 1)
        setLoadState('ready')
      } catch (requestError) {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
      }
    }
    loadLogs()
    return () => {
      active = false
    }
  }, [page, debouncedSearch, statusFilter, reloadKey])

  const filtered = Boolean(debouncedSearch) || statusFilter !== 'All'
  const start = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const end = Math.min(page * PAGE_SIZE, total)

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <div className="mb-(--space-24)">
        <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
          Activity log
        </h1>
        <p className="mt-1 text-sm text-(--muted)">
          Every application status change made by HR, grouped by applicant. Applicants with the
          newest change are listed first.
        </p>
        <p className="mt-2 max-w-[75ch] text-sm text-(--muted)">
          Changes are recorded with the staff member's name at the time they were made. Opening
          an application moves it to “In review”, so that also appears here.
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
            placeholder="Search applicant, job or staff name"
            aria-label="Search the activity log by applicant, job or staff name"
            className="w-full min-h-11 pl-10 pr-4 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value)
            setPage(1)
          }}
          className="min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
        >
          <option value="All">All statuses</option>
          {STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>{status}</option>
          ))}
        </select>
      </div>

      {loadState === 'error' && (
        <div role="alert" className="mb-6 flex flex-wrap items-center gap-4">
          <p className="text-sm text-(--danger)">
            We could not load the activity log. {loadError} Please try again.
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

      <div className="bg-white border border-(--border) rounded-(--radius-md)">
        {loadState === 'loading' ? (
          <SkeletonList rows={6} label="Loading activity…" />
        ) : loadState === 'ready' && items.length === 0 ? (
          <p className="px-5 py-8 text-sm text-(--muted)">
            {filtered
              ? 'No status changes match these filters.'
              : 'No status changes yet. As soon as HR moves an applicant to another stage, it appears here.'}
          </p>
        ) : (
          <ul>
            {items.map((group) => (
              <li
                key={group.application.id}
                className="px-5 py-4 border-b border-(--border) last:border-b-0"
              >
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold">
                      <Link
                        to={`/admin/applications/${group.application.id}`}
                        className="inline-flex min-h-11 items-center text-(--brand) hover:underline focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
                      >
                        {group.application.name || 'Applicant'}
                      </Link>
                    </h2>
                    <p className="text-sm text-(--muted)">
                      {group.application.position || '—'}
                    </p>
                  </div>
                  <p className="text-xs font-bold uppercase text-(--muted)">
                    {changesLabel(group.changeCount)}
                  </p>
                </div>

                <ol className="mt-(--space-8) border-l-2 border-(--border) pl-(--space-16)">
                  {group.changes.map((entry) => (
                    <li
                      key={entry.id}
                      className="grid gap-1.5 md:grid-cols-[1fr_1.8fr_1fr] md:items-start md:gap-4 py-2"
                    >
                      <Cell label="When">
                        <span className="text-sm text-(--muted) tabular-nums">
                          {formatDateTime(entry.at)}
                        </span>
                      </Cell>
                      <Cell label="Status change">
                        <span className="flex flex-wrap items-center gap-2">
                          {entry.previousStatus && entry.previousStatus !== entry.status && (
                            <>
                              <span className={`status ${badgeForStatus(entry.previousStatus)}`}>
                                {entry.previousStatus}
                              </span>
                              <span aria-hidden="true" className="text-(--muted)">→</span>
                            </>
                          )}
                          <span className={`status ${badgeForStatus(entry.status)}`}>{entry.status}</span>
                        </span>
                        {entry.note && (
                          <span className="mt-1 block max-w-[45ch] text-xs text-(--muted)">
                            {entry.note}
                          </span>
                        )}
                      </Cell>
                      <Cell label="Changed by">
                        <span className="text-sm text-(--ink)">
                          <span className="hidden md:inline text-(--muted)">by </span>
                          {entry.actor.name || 'Unknown staff'}
                        </span>
                      </Cell>
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-(--muted)" role="status">
          {total === 0
            ? 'No entries'
            : `Showing ${start}–${end} of ${applicantsLabel(total)} · ${changesLabel(totalChanges)}`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loadState === 'loading'}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="inline-flex min-h-11 items-center gap-1 px-4 rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase text-(--brand) disabled:cursor-not-allowed disabled:opacity-50"
          >
            <IoIosArrowBack aria-hidden="true" /> Previous
          </button>
          <span className="text-sm text-(--muted) tabular-nums">
            Page {page} of {pages}
          </span>
          <button
            type="button"
            disabled={page >= pages || loadState === 'loading'}
            onClick={() => setPage((current) => Math.min(pages, current + 1))}
            className="inline-flex min-h-11 items-center gap-1 px-4 rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase text-(--brand) disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next <IoIosArrowForward aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
