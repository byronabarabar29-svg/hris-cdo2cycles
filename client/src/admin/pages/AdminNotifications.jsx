import React from 'react'
import {
  IoIosPeople,
  IoIosCalendar,
  IoIosCheckmarkCircle,
  IoIosCloseCircle,
  IoIosBriefcase,
} from 'react-icons/io'

/* Sample data only — no wiring yet (design pass) */
const groups = [
  {
    label: 'Today',
    items: [
      {
        id: 1,
        type: 'New application',
        icon: IoIosPeople,
        iconClass: 'bg-(--info-bg) text-(--info)',
        text: 'Juan Dela Cruz applied for Service Mechanic.',
        time: '2 hours ago',
        unread: true,
      },
      {
        id: 2,
        type: 'Interview scheduled',
        icon: IoIosCalendar,
        iconClass: 'bg-(--info-bg) text-(--info)',
        text: 'Pedro Reyes (Parts Clerk) interview set for Thursday, 2:00 PM.',
        time: '5 hours ago',
        unread: true,
      },
      {
        id: 3,
        type: 'Offer accepted',
        icon: IoIosCheckmarkCircle,
        iconClass: 'bg-(--success-bg) text-(--success)',
        text: 'Ana Lim accepted the Cashier offer.',
        time: '8 hours ago',
        unread: false,
      },
    ],
  },
  {
    label: 'Earlier this week',
    items: [
      {
        id: 4,
        type: 'Application rejected',
        icon: IoIosCloseCircle,
        iconClass: 'bg-(--danger-bg) text-(--danger)',
        text: 'Jose Ramos was marked as rejected for Sales Consultant.',
        time: 'Mon, Nov 9',
        unread: false,
      },
      {
        id: 5,
        type: 'Job posted',
        icon: IoIosBriefcase,
        iconClass: 'bg-(--info-bg) text-(--info)',
        text: 'Parts Clerk (Gusa Highway branch) was posted.',
        time: 'Mon, Nov 9',
        unread: false,
      },
    ],
  },
]

export const AdminNotifications = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
            Notifications
          </h1>
          <p className="text-sm text-(--muted) mt-1">2 unread</p>
        </div>
        <button
          type="button"
          className="inline-flex items-center min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors"
        >
          Mark all read
        </button>
      </div>

      {/* Grouped lists */}
      {groups.map((group) => (
        <section key={group.label} aria-label={group.label} className="mb-8 last:mb-0">
          <h2 className="text-xs font-bold uppercase text-(--muted) mb-3">
            {group.label}
          </h2>
          <ul className="bg-white border border-(--border) rounded-(--radius-md)">
            {group.items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  aria-label={`${n.type}: ${n.text}`}
                  className={`relative w-full text-left flex items-start gap-4 px-5 py-4 border-b border-(--border) last:border-b-0 transition-colors ${
                    n.unread ? 'bg-(--info-bg)' : 'hover:bg-(--surface-muted)'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center shrink-0 w-11 h-11 rounded-(--radius-md) ${n.iconClass}`}
                  >
                    <n.icon size={22} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase text-(--muted)">
                        {n.type}
                      </span>
                      {n.unread && (
                        <span className="inline-block w-2.5 h-2.5 rounded-full bg-(--accent-strong)" aria-label="Unread" />
                      )}
                    </span>
                    <span className="block text-sm text-(--ink) mt-1 max-w-[70ch]">
                      {n.text}
                    </span>
                    <span className="block text-sm text-(--muted) mt-1">
                      {n.time}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
