import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { IoIosLogOut, IoIosNotifications } from 'react-icons/io'
import { api } from '../api.js'
import { notify } from '../utils/notify.js'
import logo from '../../media/images/logo.png'
import './User.css'

/** User-area header: Home, Profile, notifications and logout. */
export const UserNavbar = () => {
  const { id } = useParams()
  const homeTo = `/user/${id ?? '1'}/index`
  const credentialsTo = `/user/${id ?? '1'}/credentials`
  const examsTo = `/user/${id ?? '1'}/exams`
  const rolesTo = `/user/${id ?? '1'}/roles`
  const navigate = useNavigate()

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
        <NavLink to={homeTo} className="user-nav__brand">
          <img src={logo} alt="" className="user-nav__logo" />
          <span>CDO 2 Cycles</span>
        </NavLink>


        <div className="user-nav__actions">
          <div className="user-nav__links">
          <NavLink to={homeTo}  className="user-nav__link">
            Home
          </NavLink>
          <NavLink to={credentialsTo} className="user-nav__link">
            Credentials
          </NavLink>
          <Link to={rolesTo} className="user-nav__link">
            Browse roles
          </Link>
          <NavLink to={examsTo} className="user-nav__link">
            Exam
          </NavLink>
        </div>
          <Link
            to={`${homeTo}#notifications`}
            className="user-nav__icon"
            aria-label="Go to your updates"
            onClick={() => document.getElementById('notifications')?.scrollIntoView()}
          >
            <IoIosNotifications size={20} aria-hidden="true" />
            <span className="user-nav__dot" aria-hidden="true" />
          </Link>
          <button type="button" className="user-nav__icon" aria-label="Log out" title="Log out" onClick={logOut}>
            <IoIosLogOut size={20} aria-hidden="true" />
          </button>
        </div>
      </nav>
    </header>
  )
}
