import React from 'react'
import { IoIosTime, IoIosThumbsUp, IoIosPeople } from 'react-icons/io'

/* Sample data only — no API calls yet (design pass) */
const kpis = [
  {
    label: 'Avg. time to hire',
    value: '18 days',
    hint: 'From application to offer',
    icon: IoIosTime,
    iconClass: 'bg-(--info-bg) text-(--info)',
  },
  {
    label: 'Offer acceptance',
    value: '78%',
    hint: '7 of 9 offers accepted',
    icon: IoIosThumbsUp,
    iconClass: 'bg-(--success-bg) text-(--success)',
  },
  {
    label: 'Applications this month',
    value: '46',
    hint: '+12% vs last month',
    icon: IoIosPeople,
    iconClass: 'bg-(--info-bg) text-(--info)',
  },
]

const funnel = [
  { stage: 'Applied', count: 120, pct: 100, badge: '' },
  { stage: 'Reviewed', count: 84, pct: 70, badge: '' },
  { stage: 'Interviewed', count: 31, pct: 26, badge: '' },
  { stage: 'Hired', count: 12, pct: 10, badge: 'status--success' },
]

const weeks = [
  { week: 'Oct 12', count: 9 },
  { week: 'Oct 19', count: 12 },
  { week: 'Oct 26', count: 7 },
  { week: 'Nov 2', count: 14 },
  { week: 'Nov 9', count: 11 },
]
const maxWeekly = Math.max(...weeks.map((w) => w.count))

const perJob = [
  { job: 'Service Mechanic', applied: 38, reviewed: 27, interviewed: 9, hired: 4 },
  { job: 'Sales Consultant', applied: 31, reviewed: 22, interviewed: 8, hired: 3 },
  { job: 'Cashier', applied: 27, reviewed: 19, interviewed: 6, hired: 2 },
  { job: 'Parts Clerk', applied: 24, reviewed: 16, interviewed: 8, hired: 3 },
]

export const AdminStatistics = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
            Statistics
          </h1>
          <p className="text-sm text-(--muted) mt-1">
            Last 6 months · Cagayan de Oro City
          </p>
        </div>
        <select
          aria-label="Time period"
          className="min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
        >
          <option>Last 6 months</option>
          <option>Last 3 months</option>
          <option>This month</option>
        </select>
      </div>

      {/* KPI cards */}
      <section aria-label="Key metrics" className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white border border-(--border) rounded-(--radius-md) p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-3xl font-extrabold text-(--ink) leading-none">
                  {k.value}
                </p>
                <p className="text-xs font-bold uppercase text-(--muted) mt-2">
                  {k.label}
                </p>
              </div>
              <span className={`inline-flex items-center justify-center w-11 h-11 rounded-(--radius-md) ${k.iconClass}`}>
                <k.icon size={22} aria-hidden="true" />
              </span>
            </div>
            <p className="text-sm text-(--muted) mt-3">{k.hint}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Hiring funnel */}
        <section aria-label="Hiring funnel" className="bg-white border border-(--border) rounded-(--radius-md) p-5">
          <h2 className="text-sm font-bold uppercase text-(--ink) mb-4">
            Hiring funnel · all jobs
          </h2>
          <ul className="space-y-4">
            {funnel.map((f) => (
              <li key={f.stage}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-bold text-(--ink)">{f.stage}</span>
                  <span className="text-sm text-(--muted) tabular-nums">
                    {f.count} · {f.pct}%
                  </span>
                </div>
                <div
                  className="h-6 rounded-(--radius-sm) bg-(--surface-muted)"
                  role="img"
                  aria-label={`${f.stage}: ${f.count} applicants, ${f.pct} percent`}
                >
                  <div
                    className="h-full rounded-(--radius-sm) bg-(--brand-soft)"
                    style={{ width: `${f.pct}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Applications per week */}
        <section aria-label="Applications per week" className="bg-white border border-(--border) rounded-(--radius-md) p-5">
          <h2 className="text-sm font-bold uppercase text-(--ink) mb-4">
            Applications per week
          </h2>
          <div className="flex items-end justify-between gap-3 h-48">
            {weeks.map((w) => (
              <div key={w.week} className="flex-1 flex flex-col items-center gap-2">
                <span className="text-sm font-bold text-(--ink) tabular-nums">
                  {w.count}
                </span>
                <div
                  className="w-full rounded-t-(--radius-sm) bg-(--brand)"
                  role="img"
                  aria-label={`${w.week}: ${w.count} applications`}
                  style={{ height: `${(w.count / maxWeekly) * 100}%`, minHeight: '4px' }}
                />
                <span className="text-xs text-(--muted)">{w.week}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Per-job funnel table */}
      <section aria-label="Funnel per job" className="bg-white border border-(--border) rounded-(--radius-md) mt-6">
        <div className="hidden sm:grid grid-cols-[2fr_repeat(4,1fr)] gap-4 px-5 py-3 border-b border-(--border) text-xs font-bold uppercase text-(--muted)">
          <span>Job title</span>
          <span className="text-right">Applied</span>
          <span className="text-right">Reviewed</span>
          <span className="text-right">Interviewed</span>
          <span className="text-right">Hired</span>
        </div>
        <ul>
          {perJob.map((row) => (
            <li
              key={row.job}
              className="sm:grid sm:grid-cols-[2fr_repeat(4,1fr)] sm:items-center sm:gap-4 px-5 py-4 sm:py-3.5 border-b border-(--border) last:border-b-0"
            >
              <p className="font-bold text-(--ink) mb-2 sm:mb-0">{row.job}</p>
              <div className="grid grid-cols-4 gap-2 text-sm sm:contents">
                <p className="text-(--ink) tabular-nums text-right">
                  <span className="sm:hidden text-(--muted) font-normal">Applied </span>{row.applied}
                </p>
                <p className="text-(--ink) tabular-nums text-right">
                  <span className="sm:hidden text-(--muted) font-normal">Reviewed </span>{row.reviewed}
                </p>
                <p className="text-(--ink) tabular-nums text-right">
                  <span className="sm:hidden text-(--muted) font-normal">Interviewed </span>{row.interviewed}
                </p>
                <p className="text-(--ink) tabular-nums text-right">
                  <span className="sm:hidden text-(--muted) font-normal">Hired </span>{row.hired}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
