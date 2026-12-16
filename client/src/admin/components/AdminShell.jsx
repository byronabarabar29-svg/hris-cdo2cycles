import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  LuBell,
  LuBriefcase,
  LuChartColumn,
  LuClipboardCheck,
  LuHistory,
  LuLayoutDashboard,
  LuLogOut,
  LuShieldCheck,
  LuUsers,
} from 'react-icons/lu'
import { api } from '../../api.js'
import { notify } from '../../utils/notify.js'
import { useSession } from '../../layout/SessionGuard.jsx'
import { AppShell } from '../../components/shell/AppShell.jsx'
import { StaffAvatar } from '../../components/StaffAvatar.jsx'
import { ROLE_LABELS, isManager } from '../../utils/roles.js'
import { PROFILE_EVENT } from '../pages/AdminAccount.jsx'
import { GlobalSearch } from './GlobalSearch.jsx'
import { NotificationBell } from './NotificationBell.jsx'

/* Grouped by task so HR can find things by what they are doing. */
const navGroups = (user) => [
  {
    label: 'Overview',
    items: [{ to: '/admin/index', label: 'Dashboard', icon: LuLayoutDashboard }],
  },
  {
    label: 'Hiring',
    items: [
      { to: '/admin/applications', label: 'Applications', icon: LuUsers },
      ...(isManager(user)
        ? [{ to: '/admin/exams', label: 'Exams', icon: LuClipboardCheck }]
        : []),
      { to: '/admin/jobs', label: 'Jobs', icon: LuBriefcase },
    ],
  },
  {
    label: 'Insights',
    items: [
      { to: '/admin/statistics', label: 'Statistics', icon: LuChartColumn },
      { to: '/admin/logs', label: 'Activity log', icon: LuHistory },
      { to: '/admin/notifications', label: 'Notifications', icon: LuBell },
    ],
  },
  ...(isManager(user)
    ? [{ label: 'Admin', items: [{ to: '/admin/staff', label: 'Staff', icon: LuShieldCheck }] }]
    : []),
]

/** HR area frame: sidebar (desktop), rail (tablet), hamburger drawer (phone). */
export const AdminShell = ({ children }) => {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user: sessionUser } = useSession()
  const [user, setUser] = useState(sessionUser)

  useEffect(() => setUser(sessionUser), [sessionUser])
  // The account page broadcasts name/avatar edits so the sidebar stays current.
  useEffect(() => {
    const update = (event) => setUser((current) => ({ ...current, ...event.detail }))
    window.addEventListener(PROFILE_EVENT, update)
    return () => window.removeEventListener(PROFILE_EVENT, update)
  }, [])

  const logOut = async () => {
    try {
      await api.logout()
      notify('success', 'Logged out', 'You have been signed out.')
    } catch (error) {
      notify('error', 'Logout failed', error.message)
    } finally {
      navigate('/admin/login', { replace: true })
    }
  }

  const footer = [
    ...(user
      ? [{
          to: '/admin/account',
          label: user.firstName || 'My account',
          sub: ROLE_LABELS[user.role],
          icon: <StaffAvatar variant={user.avatar} size="sm" />,
        }]
      : []),
    { onClick: logOut, label: 'Log out', icon: <LuLogOut aria-hidden="true" className="shell-icon" /> },
  ]

  return (
    <AppShell
      navLabel="HR navigation"
      brand={{ to: '/admin/index', title: 'CDO 2 Cycles', subtitle: 'HR Careers Portal' }}
      groups={navGroups(user)}
      footer={footer}
      search={(props) => <GlobalSearch {...props} />}
      actions={<NotificationBell />}
      // /admin/jobs and /admin/jobs/:id share a key so the list keeps its state.
      pageKey={pathname.split('/').slice(0, 3).join('/')}
    >
      {children}
    </AppShell>
  )
}
