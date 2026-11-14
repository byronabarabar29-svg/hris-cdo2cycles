import React from 'react'
import { IoIosAdd, IoIosCreate, IoIosCloseCircle, IoIosTrash } from 'react-icons/io'

/* Sample data only — no API calls yet (design pass) */
const jobs = [
  {
    id: 1,
    title: 'Service Mechanic',
    department: 'Service',
    location: 'Gusa Highway branch',
    type: 'Full-time',
    status: 'Open',
    badge: 'status--success',
    applicants: 14,
    posted: 'Nov 3, 2026',
  },
  {
    id: 2,
    title: 'Sales Consultant',
    department: 'Sales',
    location: 'Cagayan de Oro City',
    type: 'Full-time',
    status: 'Open',
    badge: 'status--success',
    applicants: 9,
    posted: 'Nov 1, 2026',
  },
  {
    id: 3,
    title: 'Parts Clerk',
    department: 'Parts',
    location: 'Gusa Highway branch',
    type: 'Full-time',
    status: 'Open',
    badge: 'status--success',
    applicants: 0,
    posted: 'Oct 27, 2026',
  },
  {
    id: 4,
    title: 'Cashier',
    department: 'Admin',
    location: 'Cagayan de Oro City',
    type: 'Full-time',
    status: 'Closed',
    badge: '',
    applicants: 22,
    posted: 'Oct 15, 2026',
  },
  {
    id: 5,
    title: 'Loan Processor',
    department: 'Finance',
    location: 'Cagayan de Oro City',
    type: 'Contract',
    status: 'Closed',
    badge: '',
    applicants: 7,
    posted: 'Sep 30, 2026',
  },
]

const rowActions = [
  { label: 'Edit', icon: IoIosCreate, className: 'text-(--brand) hover:bg-(--info-bg)' },
  { label: 'Close', icon: IoIosCloseCircle, className: 'text-(--warning) hover:bg-(--warning-bg)' },
  { label: 'Delete', icon: IoIosTrash, className: 'text-(--danger) hover:bg-(--danger-bg)' },
]

export const AdminJobs = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
            Jobs
          </h1>
          <p className="text-sm text-(--muted) mt-1">
            3 open · 2 closed
          </p>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors"
        >
          <IoIosAdd aria-hidden="true" /> Post job
        </button>
      </div>

      {/* List card */}
      <div className="bg-white border border-(--border) rounded-(--radius-md)">
        {/* Table header row (desktop only) */}
        <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_0.7fr_0.8fr_auto] gap-4 px-5 py-3 border-b border-(--border) text-xs font-bold uppercase text-(--muted)">
          <span>Job title</span>
          <span>Department</span>
          <span>Location</span>
          <span className="text-center">Status</span>
          <span className="text-right">Applicants</span>
          <span className="text-right">Actions</span>
        </div>

        <ul>
          {jobs.map((job) => (
            <li
              key={job.id}
              className="md:grid md:grid-cols-[2fr_1fr_1fr_0.7fr_0.8fr_auto] md:items-center md:gap-4 px-5 py-4 md:py-3.5 border-b border-(--border) last:border-b-0"
            >
              {/* Mobile: stacked card layout */}
              <div className="md:contents">
                <div className="mb-2 md:mb-0">
                  <p className="font-bold text-(--ink)">{job.title}</p>
                  <p className="text-xs text-(--muted) mt-0.5">
                    {job.type} · Posted {job.posted}
                  </p>
                </div>
                <p className="text-sm text-(--ink) md:truncate">{job.department}</p>
                <p className="text-sm text-(--muted) md:truncate">{job.location}</p>
                <div className="mt-2 md:mt-0 md:text-center">
                  <span className={`status ${job.badge}`}>{job.status}</span>
                </div>
                <p className="text-sm text-(--ink) mt-1 md:mt-0 md:text-right tabular-nums">
                  <span className="md:hidden text-(--muted)">Applicants: </span>
                  {job.applicants}
                </p>
                <div className="flex md:justify-end gap-1 mt-3 md:mt-0">
                  {rowActions.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      title={a.label}
                      aria-label={`${a.label} ${job.title}`}
                      className={`inline-flex items-center justify-center w-11 h-11 rounded-(--radius-sm) transition-colors ${a.className}`}
                    >
                      <a.icon size={20} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
