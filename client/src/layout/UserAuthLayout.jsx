import { useMemo, useState } from 'react'
import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom'
import { homeFor, SessionChecking, useRedirectAlert, useSession } from './SessionGuard.jsx'
import { UserNavbar } from '../user/UserNavbar.jsx'

export const UserAuthLayout = () => {
  const location = useLocation()
  const { id } = useParams()
  const { status, user: sessionUser } = useSession()
  // Pages such as the dashboard may update the account after sign-in.
  const [updatedUser, setUser] = useState(null)
  const user = updatedUser || sessionUser

  const denial = useMemo(() => {
    if (status === 'checking') return null

    if (sessionUser?.role !== 'applicant') {
      return sessionUser
        ? {
            to: homeFor(sessionUser),
            title: 'Applicants only',
            text: 'That page is for applicants. We’ve taken you to the HR dashboard.',
          }
        : {
            to: '/login',
            title: 'Sign in required',
            text: 'Sign in to open your dashboard.',
          }
    }

    if (id && String(sessionUser.id) !== String(id)) {
      return {
        to: homeFor(sessionUser),
        title: 'Wrong account',
        text: 'That dashboard belongs to another applicant. We’ve taken you to your own.',
      }
    }

    return null
  }, [status, sessionUser, id])

  useRedirectAlert(denial)

  if (status === 'checking') return <SessionChecking />
  if (denial) return <Navigate to={denial.to} replace state={{ from: location.pathname }} />

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <UserNavbar />
      <main id="main">
        <Outlet context={{ user, setUser }} />
      </main>
    </>
  )
}
