import { Link, NavLink, useNavigate } from 'react-router-dom'
import { IoIosLogOut } from 'react-icons/io'
import logo from '../../../media/images/logo.png'
import { api } from '../../api.js'
import { notify } from '../../utils/notify.js'

const navLinkClass = ({ isActive }) =>
  `text-white hover:text-gray-900 transition-colors font-bold ${isActive ? 'underline underline-offset-4' : ''}`

export const AdminNavbar = () => {
  const navigate = useNavigate()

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

  return (
    <header className='mb-5'>
      <nav className="bg-(--brand) shadow-sm fixed top-0 left-0 w-full z-50" aria-label="HR navigation">
        <div className="max-w-6xl mx-auto px-6 min-h-16 lg:min-h-20 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">

          {/* Logo and wordmark link to the HR dashboard. */}
          <Link to="/admin/index" className="text-lg font-bold text-white tracking-tight fieldset-label">
            <img src={logo} alt="" className='max-w-20' /> CDO 2 Cycles
          </Link>

          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 sm:gap-x-6 text-sm font-medium text-gray-600">
            <NavLink to="/admin/index" className={navLinkClass}>Home</NavLink>
            <NavLink to="/admin/applications" className={navLinkClass}>Applications</NavLink>
            <NavLink to="/admin/jobs" className={navLinkClass}>Jobs</NavLink>
            <NavLink to="/admin/statistics" className={navLinkClass}>Statistics</NavLink>

            <details className="dropdown dropdown-end relative">
              <summary className="list-none cursor-pointer px-3 py-2 rounded-xl font-bold text-white hover:text-gray-900 transition-all">
                Notifications
              </summary>
              <span className="absolute top-0 right-0 block w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white pointer-events-none"></span>
              <ul className="menu dropdown-content absolute right-0 mt-3 bg-white text-gray-700 rounded-xl z-50 w-64 p-2 shadow-lg border border-gray-100">
                <li className="menu-title"><span>Notifications</span></li>
                <li><Link to="/admin/notifications" className="text-sm">View all notifications</Link></li>
              </ul>
            </details>

            <button type="button" onClick={logOut} className="text-white hover:text-gray-900 transition-colors font-bold flex justify-evenly gap-1">
              <IoIosLogOut size={20} aria-hidden="true" /> Log Out
            </button>
          </div>

        </div>
      </nav>
    </header>
  )
}
