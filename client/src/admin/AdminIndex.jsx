import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  IoIosBriefcase,
  IoIosPeople,
  IoIosCalendar,
  IoIosCheckmarkCircle,
  IoIosAlert,
  IoIosArrowForward,
  IoIosTime,
} from 'react-icons/io'
import './admin-modal.css'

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
    title: 'Aged applications',
    text: '5 applications have been waiting in “New” for more than 3 days.',
    action: 'Review applications',
    to: '/admin/applications',
  },
  {
    id: 2,
    title: 'Job needs applicants',
    text: 'Parts Clerk (Gusa Highway branch) has been open for 2 weeks with no applicants.',
    action: 'View job',
    to: '/admin/jobs',
  },
  {
    id: 3,
    title: 'Closed job with active applicants',
    text: 'Service Mechanic was closed while 2 applications are still “In review”.',
    action: '',
    to: '',
  },
]

const recentApplications = [
  { id: 1, name: 'Juan Dela Cruz', job: 'Service Mechanic', status: 'New', badge: 'status--info', time: '2 hours ago' },
  { id: 2, name: 'Maria Santos', job: 'Sales Consultant', status: 'In review', badge: 'status--warning', time: '5 hours ago' },
  { id: 3, name: 'Pedro Reyes', job: 'Parts Clerk', status: 'Interview', badge: 'status--info', time: '1 day ago' },
  { id: 4, name: 'Ana Lim', job: 'Cashier', status: 'Offer', badge: 'status--success', time: '2 days ago' },
]

const initialsOf = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

export const AdminIndex = () => {
  const navigate = useNavigate()
  const [attentionItems, setAttentionItems] = useState(needsAttention)
  const [resolveTarget, setResolveTarget] = useState(null)
  const [resolveNote, setResolveNote] = useState('')
  const [resolution, setResolution] = useState('Mark as reviewed')
  const [toast, setToast] = useState('')
  const resolveDialogRef = useRef(null)
  const resolveTriggerRef = useRef(null)
  const attentionHeadingRef = useRef(null)

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const handleClick = () => navigate('/admin/applications')

  const openResolve = (item, event) => {
    setResolveTarget(item)
    setResolveNote('')
    setResolution('Mark as reviewed')
    resolveTriggerRef.current = event.currentTarget
    resolveDialogRef.current?.showModal()
  }

  const closeResolve = () => resolveDialogRef.current?.close()

  const handleResolve = (event) => {
    event.preventDefault()
    if (!resolveTarget) return
    setAttentionItems((current) => current.filter((item) => item.id !== resolveTarget.id))
    setToast(`${resolveTarget.title} marked as resolved — preview only.`)
    closeResolve()
  }

  const handleDialogClose = () => {
    const trigger = resolveTriggerRef.current
    if (trigger && document.contains(trigger)) trigger.focus()
    else attentionHeadingRef.current?.focus()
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
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors"
        >
          View all applications <IoIosArrowForward />
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 mb-6 px-4 py-3 rounded-(--radius-md) bg-(--success-bg) text-sm text-(--success)"
        >
          <IoIosCheckmarkCircle size={18} aria-hidden="true" /> {toast}
        </div>
      )}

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
              <span className={`inline-flex items-center justify-center w-11 h-11 rounded-(--radius-md) ${s.iconClass}`}>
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
        className="bg-white border border-(--border) rounded-(--radius-md) mb-8"
      >
        <div className="flex items-center gap-2 px-5 py-4 border-b border-(--border)">
          <IoIosAlert className="text-(--warning)" aria-hidden="true" />
          <h2
            ref={attentionHeadingRef}
            tabIndex={-1}
            className="text-sm font-bold uppercase text-(--ink)"
          >
            Needs attention
          </h2>
        </div>

        {attentionItems.length === 0 ? (
          <p className="flex items-center gap-2 px-5 py-6 text-sm text-(--muted)">
            <IoIosCheckmarkCircle className="text-(--success)" aria-hidden="true" />
            All caught up. No items need attention.
          </p>
        ) : (
          <ul>
            {attentionItems.map((item) => (
              <li
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-(--border) last:border-b-0"
              >
                <p className="text-sm text-(--ink) max-w-[70ch]">
                  <span className="font-bold">{item.title} · </span>
                  {item.text}
                </p>
                <div className="flex flex-wrap items-center gap-2 sm:gap-4 shrink-0">
                  {item.to && (
                    <button
                      type="button"
                      onClick={() => navigate(item.to)}
                      className="inline-flex items-center gap-1 min-h-11 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
                    >
                      {item.action} <IoIosArrowForward aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(event) => openResolve(item, event)}
                    className="inline-flex items-center justify-center min-h-11 px-3 rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase text-(--brand) hover:bg-(--info-bg) transition-colors"
                  >
                    Resolve
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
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
          <button
            type="button"
            onClick={() => handleClick()}
            className="min-h-11 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
          >
            See all
          </button>
        </div>
        <ul>
          {recentApplications.map((a) => (
            <li
              key={a.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-(--border) last:border-b-0"
            >
              <Link
                to={`/admin/applications/${a.id}`}
                className="flex items-center gap-3 no-underline min-h-11"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-xs font-extrabold text-(--info)"
                >
                  {initialsOf(a.name)}
                </span>
                <span>
                  <span className="block font-bold text-(--ink)">{a.name}</span>
                  <span className="block text-sm text-(--muted)">{a.job}</span>
                </span>
              </Link>
              <div className="flex items-center gap-4">
                <span className={`status ${a.badge}`}>{a.status}</span>
                <span className="inline-flex items-center gap-1 text-sm text-(--muted)">
                  <IoIosTime aria-hidden="true" /> {a.time}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Resolve dialog — preview only, nothing is saved to a server */}
      <dialog
        ref={resolveDialogRef}
        className="admin-modal"
        aria-labelledby="resolve-title"
        onClose={handleDialogClose}
      >
        <div className="admin-modal__head">
          <h2 id="resolve-title">Resolve: {resolveTarget?.title ?? 'item'}</h2>
          <button
            type="button"
            className="admin-modal__close"
            onClick={closeResolve}
            aria-label="Close resolve dialog"
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <p className="admin-modal__intro">
          Add a short note, then mark this item as handled. This is a preview only.
        </p>

        <div className="admin-modal__summary">{resolveTarget?.text}</div>

        <form className="admin-modal__form" onSubmit={handleResolve}>
          <div className="admin-modal__field admin-modal__field--full">
            <label htmlFor="resolve-note">Resolution note (optional)</label>
            <textarea
              id="resolve-note"
              rows={3}
              value={resolveNote}
              onChange={(event) => setResolveNote(event.target.value)}
              placeholder="e.g. Followed up with the hiring team on Nov 11"
            />
          </div>
          <div className="admin-modal__field admin-modal__field--full">
            <label htmlFor="resolve-action">Resolution</label>
            <select
              id="resolve-action"
              value={resolution}
              onChange={(event) => setResolution(event.target.value)}
            >
              <option>Mark as reviewed</option>
              <option>Contacts updated</option>
              <option>Job reopened</option>
              <option>No action needed</option>
            </select>
          </div>
          <p className="admin-modal__note">
            Preview only — the item is removed from this list, but nothing is saved.
          </p>
          <div className="admin-modal__actions">
            <button
              type="button"
              className="admin-modal__btn admin-modal__btn--ghost"
              onClick={closeResolve}
            >
              Cancel
            </button>
            <button type="submit" className="admin-modal__btn">
              Mark as resolved
            </button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
