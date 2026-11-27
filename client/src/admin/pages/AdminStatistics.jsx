import React, { useEffect, useState } from 'react'
import { IoIosTime, IoIosThumbsUp, IoIosPeople } from 'react-icons/io'
import { api } from '../../api.js'
import { notify } from '../../utils/notify.js'

const PERIODS = [
  { value: '6m', label: 'Last 6 months' },
  { value: '3m', label: 'Last 3 months' },
  { value: '1m', label: 'This month' },
]

const formatNumber = (value) => new Intl.NumberFormat('en-PH').format(value ?? 0)

const formatWeek = (value) => {
  const date = new Date(`${String(value || '').slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-PH', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

const buildKpis = (stats) => {
  const kpis = stats.kpis || {}
  const change = kpis.applicationChange
  const offers = kpis.offers || 0
  return [
    {
      label: 'Avg. time to hire',
      value: kpis.avgTimeToHire === null || kpis.avgTimeToHire === undefined
        ? '—'
        : `${kpis.avgTimeToHire} days`,
      hint: 'From application to hire',
      icon: IoIosTime,
      iconClass: 'bg-(--info-bg) text-(--info)',
    },
    {
      label: 'Offer acceptance',
      value: kpis.offerAcceptance === null || kpis.offerAcceptance === undefined
        ? '—'
        : `${kpis.offerAcceptance}%`,
      hint: offers ? `${kpis.hired || 0} of ${offers} offers accepted` : 'No offers recorded yet',
      icon: IoIosThumbsUp,
      iconClass: 'bg-(--success-bg) text-(--success)',
    },
    {
      label: 'Applications this month',
      value: formatNumber(kpis.applicationsThisMonth),
      hint: change === null || change === undefined
        ? 'No earlier month to compare'
        : `${change > 0 ? '+' : ''}${change}% vs last month`,
      icon: IoIosPeople,
      iconClass: 'bg-(--info-bg) text-(--info)',
    },
  ]
}

export const AdminStatistics = () => {
  const [period, setPeriod] = useState('6m')
  const [stats, setStats] = useState(null)
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoadState('loading')

    const loadStatistics = async () => {
      try {
        const data = await api.getStatistics(`?period=${period}`)
        if (!active) return
        setStats(data)
        setLoadState('ready')
      } catch (requestError) {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
        notify('error', 'Could not load statistics', requestError.message)
      }
    }

    loadStatistics()
    return () => {
      active = false
    }
  }, [period, reloadKey])

  const kpis = stats ? buildKpis(stats) : []
  const funnel = stats?.funnel || []
  const weeks = stats?.weekly || []
  const perJob = stats?.perJob || []
  const maxWeekly = Math.max(1, ...weeks.map((week) => week.count || 0))
  const hasApplications = (funnel[0]?.count || 0) > 0

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
            Statistics
          </h1>
          <p className="text-sm text-(--muted) mt-1">
            {stats?.periodLabel || PERIODS.find((item) => item.value === period)?.label} · Cagayan de Oro City
          </p>
        </div>
        <select
          aria-label="Time period"
          className="min-h-11 px-3 text-sm border border-(--field-border) rounded-(--radius-sm) bg-white outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
        >
          {PERIODS.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </div>

      {loadState === 'loading' && (
        <p className="text-sm text-(--muted)" role="status">Loading statistics…</p>
      )}

      {loadState === 'error' && (
        <div className="bg-white border border-(--border) rounded-(--radius-md) p-5">
          <p className="text-(--danger) font-bold">We could not load the statistics.</p>
          <p className="text-sm text-(--muted) mt-1">{loadError}</p>
          <button
            className="button mt-4"
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {loadState === 'ready' && stats && (
        <>
          {!hasApplications && (
            <p className="text-sm text-(--muted) mb-6" role="status">
              No applications were recorded in this period.
            </p>
          )}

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
                        {formatNumber(f.count)} · {f.pct}%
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
                      {formatNumber(w.count)}
                    </span>
                    <div
                      className="w-full rounded-t-(--radius-sm) bg-(--brand)"
                      role="img"
                      aria-label={`${formatWeek(w.week)}: ${w.count} applications`}
                      style={{
                        height: `${((w.count || 0) / maxWeekly) * 100}%`,
                        minHeight: w.count ? '4px' : '0',
                      }}
                    />
                    <span className="text-xs text-(--muted)">{formatWeek(w.week)}</span>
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
            {perJob.length === 0 ? (
              <p className="px-5 py-4 text-sm text-(--muted)">No job data for this period.</p>
            ) : (
              <ul>
                {perJob.map((row) => (
                  <li
                    key={row.job}
                    className="sm:grid sm:grid-cols-[2fr_repeat(4,1fr)] sm:items-center sm:gap-4 px-5 py-4 sm:py-3.5 border-b border-(--border) last:border-b-0"
                  >
                    <p className="font-bold text-(--ink) mb-2 sm:mb-0">{row.job}</p>
                    <div className="grid grid-cols-4 gap-2 text-sm sm:contents">
                      <p className="text-(--ink) tabular-nums text-right">
                        <span className="sm:hidden text-(--muted) font-normal">Applied </span>{formatNumber(row.applied)}
                      </p>
                      <p className="text-(--ink) tabular-nums text-right">
                        <span className="sm:hidden text-(--muted) font-normal">Reviewed </span>{formatNumber(row.reviewed)}
                      </p>
                      <p className="text-(--ink) tabular-nums text-right">
                        <span className="sm:hidden text-(--muted) font-normal">Interviewed </span>{formatNumber(row.interviewed)}
                      </p>
                      <p className="text-(--ink) tabular-nums text-right">
                        <span className="sm:hidden text-(--muted) font-normal">Hired </span>{formatNumber(row.hired)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
