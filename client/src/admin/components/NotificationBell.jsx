import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  LuBell,
  LuBriefcase,
  LuCalendarDays,
  LuClipboardCheck,
  LuCircleCheck,
  LuCircleX,
  LuGift,
  LuUserCheck,
  LuUserPlus,
} from 'react-icons/lu'
import { api } from '../../api.js'
import './NotificationBell.css'

/* Bell in the header with an unread count and a short panel of recent items.
   Unread count is polled once a minute while the tab is visible. Items come from
   the server (derived from real activity; nothing is stored per notification). */

export const NOTIFICATIONS_EVENT = 'notifications:changed' // fired after "mark all read" so every bell refreshes
const POLL_MS = 60_000
const PANEL_ITEMS = 8

/** Icon + tone per notification kind (also used by the Notifications page). */
export const NOTIFICATION_STYLE = {
  application: { icon: LuUserPlus, tone: '' },
  exam: { icon: LuClipboardCheck, tone: '' },
  status: { icon: LuCalendarDays, tone: '' },
  job: { icon: LuBriefcase, tone: '' },
  staff: { icon: LuUserCheck, tone: '' },
}
export const styleOf = (item) => {
  if (item.kind === 'Hired') return { icon: LuCircleCheck, tone: 'success' }
  if (item.kind === 'Rejected') return { icon: LuCircleX, tone: 'danger' }
  if (item.kind === 'Offer') return { icon: LuGift, tone: '' }
  return NOTIFICATION_STYLE[item.type] || { icon: LuBell, tone: '' }
}

export const relativeTime = (value) => {
  const diff = Date.now() - new Date(value).getTime()
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' }).format(new Date(value))
}

export const NotificationBell = () => {
  const id = useId()
  const navigate = useNavigate()
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [unread, setUnread] = useState(0)
  const [items, setItems] = useState([])
  const [state, setState] = useState('idle') // idle | loading | ready | error

  const refreshCount = useCallback(() => {
    api.notificationSummary().then((data) => setUnread(data.unread || 0), () => {})
  }, [])

  const loadItems = useCallback(() => {
    setState('loading')
    api.listNotifications().then(
      (data) => {
        setItems(data.items || [])
        setUnread(data.unread || 0)
        setState('ready')
      },
      () => setState('error')
    )
  }, [])

  // Poll while the tab is visible; catch up when it becomes visible again.
  useEffect(() => {
    refreshCount()
    const timer = setInterval(() => {
      if (!document.hidden) refreshCount()
    }, POLL_MS)
    const onVisible = () => {
      if (!document.hidden) refreshCount()
    }
    const onChanged = () => {
      refreshCount()
      if (open) loadItems()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener(NOTIFICATIONS_EVENT, onChanged)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(NOTIFICATIONS_EVENT, onChanged)
    }
  }, [refreshCount, loadItems, open])

  useEffect(() => {
    if (!open) return undefined
    const away = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = () => {
    if (!open) loadItems()
    setOpen((value) => !value)
  }

  const markAllRead = async () => {
    try {
      await api.markNotificationsRead()
      setItems((list) => list.map((item) => ({ ...item, unread: false })))
      setUnread(0)
      window.dispatchEvent(new Event(NOTIFICATIONS_EVENT))
    } catch {
      /* the count stays; the user can try again */
    }
  }

  const go = (item) => {
    setOpen(false)
    navigate(item.to)
  }

  return (
    <div className="bell" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="bell__btn"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={toggle}
      >
        <LuBell aria-hidden="true" className="shell-icon" />
        {unread > 0 && <span className="bell__badge" aria-hidden="true">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div className="bell__panel" id={`${id}-panel`} role="dialog" aria-label="Notifications">
          <div className="bell__head">
            <h2 className="bell__title">Notifications</h2>
            <button type="button" className="bell__link" disabled={!unread} onClick={markAllRead}>
              Mark all read
            </button>
          </div>

          {state === 'loading' && !items.length && <p className="bell__state">Loading…</p>}
          {state === 'error' && <p className="bell__state bell__state--error">Could not load notifications.</p>}
          {state === 'ready' && !items.length && <p className="bell__state">You are all caught up.</p>}
          {items.length > 0 && (
            <ul className="bell__list">
              {items.slice(0, PANEL_ITEMS).map((item) => {
                const { icon: Icon, tone } = styleOf(item)
                return (
                  <li key={item.id}>
                    <button type="button" className="bell__item" data-unread={item.unread} onClick={() => go(item)}>
                      <span className={`bell__icon${tone ? ` bell__icon--${tone}` : ''}`}>
                        <Icon aria-hidden="true" className="shell-icon" />
                      </span>
                      <span className="bell__body">
                        <span className="bell__kind">
                          {item.kind}
                          {item.unread && <span className="bell__sr"> (unread)</span>}
                        </span>
                        <span className="bell__text">{item.text}</span>
                        <span className="bell__time">{relativeTime(item.at)}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}

          <div className="bell__foot">
            <Link to="/admin/notifications" className="bell__link" onClick={() => setOpen(false)}>
              See all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
