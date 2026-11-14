import React from 'react'
import { IoIosSearch, IoIosDownload, IoIosArrowForward } from 'react-icons/io'
import { Link, Outlet, useParams } from 'react-router-dom'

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

export const AdminApplications = () => {
  const { id } = useParams()
  const selected = applications[0]

  if (id) return <Outlet />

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
            placeholder="Search by name or email"
            className="w-full min-h-11 pl-10 pr-4 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
          />
        </div>
        <select
          aria-label="Filter by status"
          className="min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
        >
          {statuses.map((s) => (
            <option key={s}>{s === 'All' ? 'All statuses' : s}</option>
          ))}
        </select>
        <select
          aria-label="Filter by job"
          className="min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
        >
          <option>All jobs</option>
          <option>Service Mechanic</option>
          <option>Sales Consultant</option>
          <option>Parts Clerk</option>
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
          <ul>
            {applications.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/admin/applications/${a.id}`}
                  className="block w-full text-left no-underline md:grid md:grid-cols-[1.5fr_1fr_0.9fr_auto] md:items-center md:gap-4 px-5 py-4 md:py-3.5 border-b border-(--border) last:border-b-0 transition-colors hover:bg-(--surface-muted)"
                >
                  <div className="mb-2 md:mb-0">
                    <p className="font-bold text-(--ink)">{a.name}</p>
                    <p className="text-xs text-(--muted) mt-0.5">{a.email}</p>
                  </div>
                  <p className="text-sm text-(--muted) md:truncate">{a.job}</p>
                  <div className="mt-2 md:mt-0 md:text-center">
                    <span className={`status ${a.badge}`}>{a.status}</span>
                  </div>
                  <p className="text-sm text-(--muted) mt-1 md:mt-0 md:text-right md:whitespace-nowrap">
                    {a.received.split('·')[0].trim()}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Detail panel */}
        <aside
          aria-label="Application details"
          className="bg-white border border-(--border) rounded-(--radius-md) p-5 lg:sticky lg:top-24"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-(--ink)">{selected.name}</h2>
              <p className="text-sm text-(--muted) mt-0.5">
                Applied for {selected.job}
              </p>
            </div>
            <span className={`status ${selected.badge}`}>{selected.status}</span>
          </div>

          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-(--muted)">Email</dt>
              <dd className="text-(--ink) font-medium break-all text-right">
                {selected.email}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-(--muted)">Mobile</dt>
              <dd className="text-(--ink) font-medium">{selected.mobile}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-(--muted)">Received</dt>
              <dd className="text-(--ink) font-medium text-right">
                {selected.received}
              </dd>
            </div>
          </dl>

          <div className="mt-5 pt-5 border-t border-(--border)">
            <p className="text-xs font-bold uppercase text-(--muted) mb-2">
              Applicant note
            </p>
            <p className="text-sm text-(--ink) leading-relaxed max-w-[70ch]">
              {selected.note}
            </p>
          </div>

          {/* Actions (design only — no handlers yet) */}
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
                defaultValue={selected.status}
                className="w-full min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
              >
                {statuses.filter((s) => s !== 'All').map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors"
            >
              <IoIosDownload aria-hidden="true" /> Download résumé
            </button>
            <Link
              to={`/admin/applications/${selected.id}`}
              className="flex items-center justify-center gap-1 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
            >
              Open full profile <IoIosArrowForward aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
