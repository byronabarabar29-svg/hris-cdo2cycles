import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { api, getAccessToken } from '../api.js'
import { notifyRestricted } from '../utils/notify.js'
import { isManager, isStaff } from '../utils/roles.js'

const SessionContext = createContext(null)

export const homeFor = (user) => {
  if (isStaff(user)) return '/admin/index'
  if (user?.id) return `/user/${user.id}/index`
  return '/login'
}

/** Resolves the current account once, then shares it with every nested consumer. */
export function useSession() {
  const shared = useContext(SessionContext)
  const [local, setLocal] = useState({ status: 'checking', user: null })

  useEffect(() => {
    if (shared) return undefined
    let active = true

    if (!getAccessToken()) {
      setLocal({ status: 'ready', user: null })
      return () => {
        active = false
      }
    }

    api.me()
      .then((data) => {
        if (active) setLocal({ status: 'ready', user: data?.user || null })
      })
      .catch(() => {
        if (active) setLocal({ status: 'ready', user: null })
      })

    return () => {
      active = false
    }
  }, [shared])

  return shared ?? local
}

export function SessionChecking() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <p className="text-sm font-semibold text-gray-500" role="status">Checking your session…</p>
    </div>
  )
}

/** Fires once per denial, including under StrictMode's repeated effect setup. */
export const useRedirectAlert = (denial) => {
  const shown = useRef(null)

  useEffect(() => {
    if (!denial) return
    const key = `${denial.title}|${denial.text}`
    if (shown.current === key) return
    shown.current = key
    notifyRestricted(denial.title, denial.text)
  }, [denial])
}

/**
 * `public` allows guests and applicants to browse jobs; admins stay in HR.
 * `guest` keeps signed-in accounts out of login screens.
 * `admin` / `applicant` keep each account inside its own area.
 */
export const SessionGuard = ({ allow, children }) => {
  const session = useSession()
  const location = useLocation()
  const { status, user } = session

  const denial = useMemo(() => {
    if (status === 'checking') return null

    if (allow === 'guest' && user) {
      return {
        to: homeFor(user),
        title: 'Already signed in',
        text: 'You’re signed in, so that page is not available. We’ve taken you to your dashboard.',
      }
    }

    if (allow === 'public' && isStaff(user)) {
      return {
        to: homeFor(user),
        title: 'HR only',
        text: 'That page is for applicants. We’ve taken you back to the HR dashboard.',
      }
    }

    if (allow === 'admin' && !isStaff(user)) {
      return user
        ? {
            to: homeFor(user),
            state: { from: location.pathname },
            title: 'HR only',
            text: 'That page is for HR staff. We’ve taken you back to your own dashboard.',
          }
        : {
            to: '/admin/login',
            state: { from: location.pathname },
            title: 'Sign in required',
            text: 'Sign in with an HR account to open that page.',
          }
    }

    // Nested inside the admin guard: Sudo / RST Admin only (e.g. staff management).
    if (allow === 'manager' && !isManager(user)) {
      return {
        to: isStaff(user) ? '/admin/index' : homeFor(user),
        title: 'Not available',
        text: 'Only Sudo and RST Admin accounts can open that page.',
      }
    }

    if (allow === 'applicant' && user?.role !== 'applicant') {
      return user
        ? {
            to: homeFor(user),
            title: 'Applicants only',
            text: 'That page is for applicants. We’ve taken you to the HR dashboard.',
          }
        : {
            to: '/login',
            title: 'Sign in required',
            text: 'Sign in to open that page.',
          }
    }

    return null
  }, [allow, status, user, location.pathname])

  useRedirectAlert(denial)
  const value = useMemo(() => ({ status, user }), [status, user])

  if (status === 'checking') return <SessionChecking />
  if (denial) return <Navigate to={denial.to} replace state={denial.state} />

  return (
    <SessionContext.Provider value={value}>
      {children ?? <Outlet />}
    </SessionContext.Provider>
  )
}

/** Used by the old shorthand URLs so the destination follows the signed-in account. */
export const HomeRedirect = () => {
  const { status, user } = useSession()
  if (status === 'checking') return <SessionChecking />
  return <Navigate to={homeFor(user)} replace />
}
