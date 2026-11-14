import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { api, getAccessToken, setAccessToken } from '../api.js'

/**
 * Resolves the current session, trying the refresh cookie when the stored
 * access token is missing or expired.
 */
async function loadSession() {
  const readSession = async () => {
    const data = await api.me()
    return data.user
  }

  if (getAccessToken()) {
    try {
      return await readSession()
    } catch {
      // Access token expired (or was rejected); fall through to the refresh cookie.
    }
  }

  const refreshed = await api.refresh()
  setAccessToken(refreshed.accessToken)
  return readSession()
}

export const AdminGuard = () => {
  const location = useLocation()
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    let cancelled = false

    loadSession()
      .then((user) => {
        if (!cancelled) setStatus(user?.role === 'admin' ? 'allowed' : 'denied')
      })
      .catch(() => {
        if (!cancelled) setStatus('denied')
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (status === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <p className="text-sm font-semibold text-gray-500" role="status">
          Checking your session…
        </p>
      </div>
    )
  }

  if (status === 'denied') {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  return <Outlet />
}
