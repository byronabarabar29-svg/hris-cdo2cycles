import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { LuBell, LuBriefcase, LuClipboardCheck, LuFileText, LuHouse, LuLogOut } from 'react-icons/lu'
import { api } from '../api.js'
import { notify } from '../utils/notify.js'
import logo from '../../media/images/logo.png'
import './User.css'

/** Applicant header. Phone (<768px): brand + updates + log out on top, and the
    four page links as a bottom tab bar within thumb reach. Tablet/desktop: one
    top bar with inline links. Same markup for both; CSS moves the list. */
export const UserNavbar = () => {
  const { id } = useParams()
  const base = `/user/${id ?? '1'}`
  const homeTo = `${base}/index`
  const navigate = useNavigate()

  const links = [
    { to: homeTo, label: 'Home', icon: LuHouse },
    { to: `${base}/roles`, label: 'Roles', icon: LuBriefcase },
    { to: `${base}/credentials`, label: 'Credentials', icon: LuFileText },
    { to: `${base}/exams`, label: 'Exam', icon: LuClipboardCheck },
  ]

  const logOut = async () => {
    try {
      await api.logout()
      notify('success', 'Logged out', 'You have been signed out.')
    } catch (error) {
      notify('error', 'Logout failed', error.message)
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <header className="user-header">
      <nav className="user-nav" aria-label="User navigation">
        <Link to={homeTo} className="user-nav__brand">
          <img src={logo} alt="" className="user-nav__logo" />
          <span>CDO 2 Cycles</span>
        </Link>

        <ul className="user-nav__links">
          {links.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink to={to} className="user-nav__link">
                <Icon aria-hidden="true" className="user-nav__link-icon" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="user-nav__actions">
          <Link
            to={`${homeTo}#notifications`}
            className="user-nav__icon"
            aria-label="Your updates"
            // Already on Home: the route does not change, so scroll here.
            onClick={() => document.getElementById('notifications')?.scrollIntoView()}
          >
            <LuBell aria-hidden="true" className="user-nav__icon-svg" />
          </Link>
          <button type="button" className="user-nav__icon" aria-label="Log out" title="Log out" onClick={logOut}>
            <LuLogOut aria-hidden="true" className="user-nav__icon-svg" />
          </button>
        </div>
      </nav>
    </header>
  )
}
