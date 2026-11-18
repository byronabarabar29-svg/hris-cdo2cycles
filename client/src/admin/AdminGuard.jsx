import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'


export const AdminGuard = () => {
  const location = useLocation()
  const [status, setStatus] = useState('checking')

  // useEffect(() => {
  //   let cancelled = false

  //   loadSession()
  //     .then((user) => {
  //       if (!cancelled) setStatus(user?.role === 'admin' ? 'allowed' : 'denied')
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
