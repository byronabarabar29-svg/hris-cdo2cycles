import { NavLink, useNavigate, useParams } from 'react-router-dom'
import { IoIosLogOut, IoIosNotifications } from 'react-icons/io'
import logo from '../../media/images/logo.png'
import './User.css'

/**
 * User-area header: Home, Profile, notifications and logout.
 * Design pass only — the logout control has no auth wiring yet.
 */
export const UserNavbar = () => {
  const { id } = useParams()
  const homeTo = `/user/${id ?? '1'}/index`
  const credentialsTo = `/user/${id ?? '1'}/credentials`
  const examsTo = `/user/${id ?? '1'}/exams`
  const navigate = useNavigate()

  const logOut = () =>{
    navigate('/')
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
          <NavLink to={`${homeTo}#profile`} className="user-nav__link">
            Profile
          </NavLink>
          <NavLink to={credentialsTo} className="user-nav__link">
            Credentials
          </NavLink>
          <NavLink to={examsTo} className="user-nav__link">
            Exam
          </NavLink>
        </div>
          <a href="#notifications" className="user-nav__icon" aria-label="Notifications, 2 unread">
            <IoIosNotifications size={20} aria-hidden="true" />
            <span className="user-nav__dot" aria-hidden="true" />
          </a>
          <button type="button" className="user-nav__icon" aria-label="Log out" title="Log out">
            <IoIosLogOut size={20} aria-hidden="true" onClick={() => logOut()}/>
          </button>
        </div>
      </nav>
    </header>
  )
}
