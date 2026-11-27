import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api.js'
import { notify } from '../../utils/notify.js'
import { NOTIFICATIONS_EVENT, relativeTime, styleOf } from '../components/NotificationBell.jsx'

const startOfToday = () => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
}

export const AdminNotifications = () => {
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [state, setState] = useState('loading') // loading | ready | error
  const [error, setError] = useState('')
  const [marking, setMarking] = useState(false)

  const load = useCallback(() => {
    api.listNotifications().then(
      (data) => {
        setItems(data.items || [])
        setState('ready')
      },
      (failure) => {
        setError(failure.message)
        setState('error')
      }
    )
  }, [])

  useEffect(load, [load])
  // The bell marks everything read too; stay in step with it.
  useEffect(() => {
    window.addEventListener(NOTIFICATIONS_EVENT, load)
    return () => window.removeEventListener(NOTIFICATIONS_EVENT, load)
  }, [load])

  const unread = items.filter((item) => item.unread).length
  const groups = useMemo(() => {
    const today = startOfToday()
    const recent = items.filter((item) => new Date(item.at).getTime() >= today)
    const earlier = items.filter((item) => new Date(item.at).getTime() < today)
    return [
      { label: 'Today', items: recent },
      { label: 'Earlier', items: earlier },
    ].filter((group) => group.items.length)
  }, [items])

  const markAllRead = async () => {
    setMarking(true)
    try {
      await api.markNotificationsRead()
      setItems((list) => list.map((item) => ({ ...item, unread: false })))
      window.dispatchEvent(new Event(NOTIFICATIONS_EVENT))
    } catch (failure) {
      notify('error', 'That did not work', failure.message)
    } finally {
      setMarking(false)
    }
  }

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">Notifications</h1>
          <p className="text-sm text-(--muted) mt-1" aria-live="polite">
            {state === 'ready' ? (unread ? `${unread} unread` : 'All caught up') : 'Last 14 days'}
          </p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          disabled={marking || unread === 0}
          className="inline-flex items-center min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Mark all read
        </button>
      </div>

      {state === 'loading' && <p className="text-sm text-(--muted)">Loading notifications…</p>}
      {state === 'error' && (
        <p role="alert" className="text-sm text-(--danger)">Could not load notifications. {error}</p>
      )}
      {state === 'ready' && items.length === 0 && (
        <p className="text-sm text-(--muted)">Nothing new in the last 14 days.</p>
      )}

      {groups.map((group) => (
        <section key={group.label} aria-label={group.label} className="mb-8 last:mb-0">
          <h2 className="text-xs font-bold uppercase text-(--muted) mb-3">{group.label}</h2>
          <ul className="bg-white border border-(--border) rounded-(--radius-md)">
            {group.items.map((item) => {
              const { icon: Icon, tone } = styleOf(item)
              const toneClass =
                tone === 'success' ? 'bg-(--success-bg) text-(--success)'
                  : tone === 'danger' ? 'bg-(--danger-bg) text-(--danger)'
                    : 'bg-(--info-bg) text-(--info)'
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => navigate(item.to)}
                    aria-label={`${item.kind}: ${item.text}`}
                    className={`relative w-full text-left flex items-start gap-4 px-5 py-4 border-b border-(--border) last:border-b-0 transition-colors ${
                      item.unread ? 'bg-(--info-bg)' : 'hover:bg-(--surface-muted)'
                    }`}
                  >
                    <span className={`inline-flex items-center justify-center shrink-0 w-11 h-11 rounded-(--radius-md) ${toneClass}`}>
                      <Icon size={22} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase text-(--muted)">{item.kind}</span>
                        {item.unread && (
                          <span className="inline-block w-2.5 h-2.5 rounded-full bg-(--accent-strong)" aria-label="Unread" />
                        )}
                      </span>
                      <span className="block text-sm text-(--ink) mt-1 max-w-[70ch]">{item.text}</span>
                      <span className="block text-sm text-(--muted) mt-1">{relativeTime(item.at)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
