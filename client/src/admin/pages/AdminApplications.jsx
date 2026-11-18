import React, { useState } from 'react'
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
import { Link, Outlet, useParams } from 'react-router-dom'
import {
  ApplicationTimeline,
  badgeForStatus,
} from '../applications-components/ApplicationTimeline'

/* Sample data only — no API calls yet (design pass) */
export const applications = [
  {
    id: 1,
    name: 'Juan Dela Cruz',
    email: 'juan.delacruz@example.com',
    mobile: '0917 123 4567',
    job: 'Service Mechanic',
    status: 'New',
    badge: 'status--info',
    received: 'Nov 10, 2026 · 2 hours ago',
    note: '5 years experience servicing motorcycles, TESDA-certified.',
  },
  {
    id: 2,
    name: 'Maria Santos',
    email: 'maria.santos@example.com',
    mobile: '0995 234 5678',
    job: 'Sales Consultant',
    status: 'In review',
    badge: 'status--warning',
    received: 'Nov 10, 2026 · 5 hours ago',
    note: 'Background in retail sales, familiar with Yamaha lineup.',
  },
  {
    id: 3,
    name: 'Pedro Reyes',
    email: 'pedro.reyes@example.com',
    mobile: '0920 345 6789',
    job: 'Parts Clerk',
    status: 'Interview',
    badge: 'status--info',
    received: 'Nov 9, 2026',
    note: 'Interview scheduled Thursday, 2:00 PM.',
  },
  {
    id: 4,
    name: 'Ana Lim',
    email: 'ana.lim@example.com',
    mobile: '0906 456 7890',
    job: 'Cashier',
    status: 'Offer',
    badge: 'status--success',
    received: 'Nov 8, 2026',
    note: 'Offer sent Nov 9, waiting for response.',
  },
  {
    id: 5,
    name: 'Jose Ramos',
    email: 'jose.ramos@example.com',
    mobile: '0918 567 8901',
    job: 'Sales Consultant',
    status: 'Rejected',
    badge: 'status--danger',
    received: 'Nov 6, 2026',
    note: 'Declined after first interview.',
  },
]

const statuses = ['All', 'New', 'In review', 'Interview', 'Offer', 'Hired', 'Rejected']
const jobFilters = ['All jobs', ...new Set(applications.map((a) => a.job))]

const initialsOf = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

const resumeNameOf = (name) => `${name.toLowerCase().replace(/\s+/g, '-')}-resume.pdf`

export const AdminApplications = () => {
  const { id } = useParams()
  const [selectedId, setSelectedId] = useState(applications[0].id)
  const [statusOverrides, setStatusOverrides] = useState({})
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [jobFilter, setJobFilter] = useState('All jobs')

  if (id) return <Outlet />

  const statusOf = (application) => statusOverrides[application.id] ?? application.status

  const visibleApplications = applications.filter((a) => {
    const matchesSearch = `${a.name} ${a.email}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
    const matchesStatus = statusFilter === 'All' || statusOf(a) === statusFilter
    const matchesJob = jobFilter === 'All jobs' || a.job === jobFilter
    return matchesSearch && matchesStatus && matchesJob
  })

  const selected = applications.find((a) => a.id === selectedId) ?? applications[0]
  const selectedStatus = statusOf(selected)
  const hasOverride = Object.prototype.hasOwnProperty.call(statusOverrides, selected.id)

  const handleStatusChange = (event) => {
    const value = event.target.value
    setStatusOverrides((current) => ({ ...current, [selected.id]: value }))
    setMessage(`Status changed to ${value} — preview only.`)
  }

  const undoStatus = () => {
    setStatusOverrides((current) => {
      const next = { ...current }
      delete next[selected.id]
      return next
    })
    setMessage('Status change undone.')
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
          Applications
        </h1>
        <p className="text-sm text-(--muted) mt-1">
          34 total · 8 new · 3 interviews scheduled
        </p>
      </div>

      {/* Filter bar */}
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
          {statuses.map((s) => (
            <option key={s} value={s}>{s === 'All' ? 'All statuses' : s}</option>
          ))}
        </select>
        <select
          aria-label="Filter by job"
          value={jobFilter}
          onChange={(event) => setJobFilter(event.target.value)}
          className="min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
        >
          {jobFilters.map((job) => (
            <option key={job}>{job}</option>
          ))}
        </select>
      </div>

      {/* List + detail panel */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.7fr_1fr] gap-6 items-start">
        {/* Applications list */}
        <div className="bg-white border border-(--border) rounded-(--radius-md)">
          <div className="hidden md:grid grid-cols-[1.5fr_1fr_0.9fr_auto] gap-4 px-5 py-3 border-b border-(--border) text-xs font-bold uppercase text-(--muted)">
            <span>Applicant</span>
            <span>Job</span>
            <span className="text-center">Status</span>
            <span className="text-right">Received</span>
          </div>
          {visibleApplications.length === 0 ? (
            <p className="px-5 py-8 text-sm text-(--muted)">
              No applications match these filters.
            </p>
          ) : (
            <ul>
              {visibleApplications.map((a) => (
                <li key={a.id}>
                  <Link
                    to={`/admin/applications/${a.id}`}
                    onClick={() => {
                      setSelectedId(a.id)
                      setMessage('')
                    }}
                    aria-current={a.id === selectedId ? 'true' : undefined}
                    className={`block w-full text-left no-underline md:grid md:grid-cols-[1.5fr_1fr_0.9fr_auto] md:items-center md:gap-4 px-5 py-4 md:py-3.5 border-b border-(--border) last:border-b-0 transition-colors ${
                      a.id === selectedId
                        ? 'bg-(--info-bg) border-l-4 border-l-(--brand) pl-4'
                        : 'hover:bg-(--surface-muted)'
                    }`}
                  >
                    <div className="mb-2 md:mb-0 flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-xs font-extrabold text-(--info)"
                      >
                        {initialsOf(a.name)}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold text-(--ink)">{a.name}</span>
                        <span className="block text-xs text-(--muted) truncate">{a.email}</span>
                      </span>
                    </div>
                    <p className="text-sm text-(--muted) md:truncate">{a.job}</p>
                    <div className="mt-2 md:mt-0 md:text-center">
                      <span className={`status ${badgeForStatus(statusOf(a))}`}>{statusOf(a)}</span>
                    </div>
                    <p className="text-sm text-(--muted) mt-1 md:mt-0 md:text-right md:whitespace-nowrap">
                      {a.received.split('·')[0].trim()}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Detail panel */}
        <aside
          aria-label="Application details"
          className="bg-white border border-(--border) rounded-(--radius-md) p-5 lg:sticky lg:top-24"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-sm font-extrabold text-(--info)"
              >
                {initialsOf(selected.name)}
              </span>
              <div>
                <h2 className="text-lg font-bold text-(--ink)">{selected.name}</h2>
                <p className="text-sm text-(--muted) mt-0.5">
                  Applied for {selected.job}
                </p>
              </div>
            </div>
            <span className={`status ${badgeForStatus(selectedStatus)}`}>{selectedStatus}</span>
          </div>

          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="inline-flex items-center gap-2 text-(--muted)">
                <IoIosMail aria-hidden="true" /> Email
              </dt>
              <dd className="text-(--ink) font-medium break-all text-right">
                {selected.email}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="inline-flex items-center gap-2 text-(--muted)">
                <IoIosPhonePortrait aria-hidden="true" /> Mobile
              </dt>
              <dd className="text-(--ink) font-medium">{selected.mobile}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="inline-flex items-center gap-2 text-(--muted)">
                <IoIosTime aria-hidden="true" /> Received
              </dt>
              <dd className="text-(--ink) font-medium text-right">
                {selected.received}
              </dd>
            </div>
          </dl>

          <div className="mt-5">
            <p className="text-xs font-bold uppercase text-(--muted) mb-2">
              Applicant note
            </p>
            <p className="text-sm text-(--ink) leading-relaxed max-w-[70ch] border-l-4 border-(--info) bg-(--info-bg) px-4 py-3 rounded-r-(--radius-sm)">
              {selected.note}
            </p>
          </div>

          <div className="mt-5 pt-5 border-t border-(--border)">
            <p className="text-xs font-bold uppercase text-(--muted) mb-3">Progress</p>
            <ApplicationTimeline status={selectedStatus} />
          </div>

          <div className="mt-5 pt-5 border-t border-(--border)">
            <p className="text-xs font-bold uppercase text-(--muted) mb-2">Documents</p>
            <div className="flex items-center gap-3 rounded-(--radius-sm) border border-(--border) p-3">
              <IoIosDocument size={22} className="text-(--brand) shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-(--ink) truncate">
                  {resumeNameOf(selected.name)}
                </p>
                <p className="text-xs text-(--muted)">PDF · 128 KB · sample file</p>
              </div>
            </div>
          </div>

          {/* Actions — local preview only, no requests are made */}
          <div className="mt-5 pt-5 border-t border-(--border) space-y-4">
            <div>
              <label
                htmlFor="detail-status"
                className="block text-xs font-bold uppercase text-(--muted) mb-2"
              >
                Status
              </label>
              <select
                id="detail-status"
                value={selectedStatus}
                onChange={handleStatusChange}
                className="w-full min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
              >
                {statuses.filter((s) => s !== 'All').map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              {message && (
                <div
                  role="status"
                  className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-(--muted)"
                >
                  <span>{message}</span>
                  {hasOverride && (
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
              onClick={() => setMessage('Preview only — no résumé was downloaded.')}
              className="w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors"
            >
              <IoIosDownload aria-hidden="true" /> Download résumé
            </button>
            <Link
              to={`/admin/applications/${selected.id}`}
              className="flex items-center justify-center gap-1 min-h-11 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
            >
              Open full profile <IoIosArrowForward aria-hidden="true" />
            </Link>
            <p className="text-xs text-(--muted)">
              Preview only — changes here are not saved.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
