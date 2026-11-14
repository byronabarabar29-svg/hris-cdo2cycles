import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoIosBriefcase,
  IoIosPeople,
  IoIosCalendar,
  IoIosCheckmarkCircle,
  IoIosAlert,
  IoIosArrowForward,
} from 'react-icons/io'

/* Sample data only — no API calls yet (design pass) */
const stats = [
  {
    label: 'Open jobs',
    value: '12',
    hint: '2 posted this week',
    icon: IoIosBriefcase,
    iconClass: 'bg-(--info-bg) text-(--info)',
  },
  {
    label: 'New applications',
    value: '8',
    hint: '5 waiting over 3 days',
    icon: IoIosPeople,
    iconClass: 'bg-(--warning-bg) text-(--warning)',
  },
  {
    label: 'Interviews this week',
    value: '3',
    hint: 'Next: Thu, 2:00 PM',
    icon: IoIosCalendar,
    iconClass: 'bg-(--info-bg) text-(--info)',
  },
  {
    label: 'Hired this month',
    value: '2',
    hint: 'Service, Sales',
    icon: IoIosCheckmarkCircle,
    iconClass: 'bg-(--success-bg) text-(--success)',
  },
]

const needsAttention = [
  {
    id: 1,
    text: '5 applications have been waiting in “New” for more than 3 days.',
    action: 'Review applications',
  },
  {
    id: 2,
    text: 'Parts Clerk (Gusa Highway branch) has been open for 2 weeks with no applicants.',
    action: 'View job',
  },
  {
    id: 3,
    text: 'Service Mechanic was closed while 2 applications are still “In review”.',
    action: 'Resolve',
  },
]

const recentApplications = [
  { name: 'Juan Dela Cruz', job: 'Service Mechanic', status: 'New', badge: 'status--info', time: '2 hours ago' },
  { name: 'Maria Santos', job: 'Sales Consultant', status: 'In review', badge: 'status--warning', time: '5 hours ago' },
  { name: 'Pedro Reyes', job: 'Parts Clerk', status: 'Interview', badge: 'status--info', time: '1 day ago' },
  { name: 'Ana Lim', job: 'Cashier', status: 'Offer', badge: 'status--success', time: '2 days ago' },
]

export const AdminIndex = () => {
  const navigate = useNavigate()

  const handleClick = () =>{
    navigate('/admin/applications')
  }
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
            Dashboard
          </h1>
          <p className="text-sm text-(--muted) mt-1">
            Tuesday, November 10, 2026 · Cagayan de Oro City
          </p>
        </div>
        <a
          href="#"
          className="inline-flex items-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors"
          onClick={() =>handleClick()}
        >
          View all applications <IoIosArrowForward />
        </a>
      </div>

      {/* Summary counts */}
      <section aria-label="Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <div
            key={s.label}
            className="bg-white border border-(--border) rounded-(--radius-md) p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-3xl font-extrabold text-(--ink) leading-none">
                  {s.value}
                </p>
                <p className="text-xs font-bold uppercase text-(--muted) mt-2">
                  {s.label}
                </p>
              </div>
              <span className={`inline-flex items-center justify-center w-11 h-11 rounded-md   ${s.iconClass}`}>
                <s.icon size={22} aria-hidden="true" />
              </span>
            </div>
            <p className="text-sm text-(--muted) mt-3">{s.hint}</p>
          </div>
        ))}
      </section>

      {/* Needs attention */}
      <section
        aria-label="Needs attention"
        className="bg-white border border-(--border) rounded-md mb-8"
      >
        <div className="flex items-center gap-2 px-5 py-4 border-b border-(--border)">
          <IoIosAlert className="text-(--warning)" aria-hidden="true" />
          <h2 className="text-sm font-bold uppercase text-(--ink)">
            Needs attention
          </h2>
        </div>
        <ul>
          {needsAttention.map((item) => (
            <li
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-(--border) last:border-b-0"
            >
              <p className="text-sm text-(--ink) max-w-[70ch]">{item.text}</p>
              <a
                href="#"
                className="text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep) inline-flex items-center gap-1"
              >
                {item.action} <IoIosArrowForward aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* Recent applications */}
      <section
        aria-label="Recent applications"
        className="bg-white border border-(--border) rounded-(--radius-md)"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-(--border)">
          <h2 className="text-sm font-bold uppercase text-(--ink)">
            Recent applications
          </h2>
          <a
            href="#"
            className="text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
            onClick={() => handleClick()}
          >
            See all
          </a>
        </div>
        <ul>
          {recentApplications.map((a) => (
            <li
              key={a.name}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-(--border) last:border-b-0"
            >
              <div>
                <p className="font-bold text-(--ink)">{a.name}</p>
                <p className="text-sm text-(--muted)">{a.job}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className={`status ${a.badge}`}>{a.status}</span>
                <span className="text-sm text-(--muted)">{a.time}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
