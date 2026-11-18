import { Outlet } from 'react-router-dom'
import { UserNavbar } from '../user/UserNavbar.jsx'

export const UserAuthLayout = () => {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <UserNavbar />
      <main id="main">
        <Outlet />
      </main>
    </>
  )
}
