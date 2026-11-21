import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { api, getAccessToken } from '../api.js'

export const AdminGuard = () => {
  const location = useLocation()
  const [status, setStatus] = useState('checking')

  // useEffect(() => {
  //   let cancelled = false

  //   if (!getAccessToken()) {
  //     setStatus('denied')
  //     return undefined
  //   }

  //   api.me()
  //     .then((data) => {
  //       if (!cancelled) setStatus(data.user?.role === 'admin' ? 'allowed' : 'denied')
  //     })
  //     .catch(() => {
  //       if (!cancelled) setStatus('denied')
  //     })

  //   return () => {
  //     cancelled = true
  //   }
  // }, [])

  // if (status === 'checking') {
  //   return (
  //     <div className="min-h-screen flex items-center justify-center px-4">
  //       <p className="text-sm font-semibold text-gray-500" role="status">
  //         Checking your session…
  //       </p>
  //     </div>
  //   )
  // }

  // if (status === 'denied') {
  //   return (
  //     <Navigate
  //       to="/admin/login"
  //       replace
  //       state={{ from: location.pathname }}
  //     />
  //   )
  // }

  return <Outlet />
}
