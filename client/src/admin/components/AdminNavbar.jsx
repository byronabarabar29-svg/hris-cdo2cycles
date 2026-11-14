import React from 'react'
import logo from '../../../media/images/logo.png'
import { IoIosLogOut } from "react-icons/io";
import { Link, NavLink } from 'react-router-dom'

const navLinkClass = ({ isActive }) =>
  `text-white hover:text-gray-900 transition-colors font-bold ${isActive ? 'underline underline-offset-4' : ''}`
import { useNavigate } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import { api } from '../../api.js';

export const AdminNavbar = () => {
  const location = useLocation()
  const navigate = useNavigate()

  const loginLocation = '/admin/login'
  
  const handleLogout = async () => {
    try {
      await api.logout()
    } catch {
      // The local session is cleared by api.logout even if the request fails.
    }
    navigate('/admin/login', { replace: true })
  }

  return (
    <header className='mb-5'>
        <nav className="bg-(--brand) shadow-sm fixed top-0 left-0 w-full z-50">
      <div className="max-w-6xl mx-auto px-6 h-16 lg:h-20 flex items-center justify-between">
        
        {/* <!-- Logo --> */}
        <a href="#" className="text-lg font-bold text-white tracking-tight fieldset-label ">
          <img src={logo} className='max-w-20'/> CDO 2 Cycles
        </a>

        {/* <!-- Navigation Links --> */}
        <div className="flex items-center space-x-6 text-sm font-medium text-gray-600">
          {location.pathname === '/admin/login' ? (
          <NavLink to="/admin/login" className={navLinkClass}>Home</NavLink>
          ) : (
          <>
          <NavLink to="/admin/index" className={navLinkClass}>Home</NavLink>
          <NavLink to="/admin/applications" className={navLinkClass}>Applications</NavLink>
          <NavLink to="/admin/jobs" className={navLinkClass}>Jobs</NavLink>
          <NavLink to="/admin/statistics" className={navLinkClass}>Statistics</NavLink>

           {/* NOTIFICATION BUTTON */}
            <div> 
            <details className="dropdown dropdown-end relative">

            <summary className="list-none cursor-pointer px-3 py-2 rounded-xl font-bold text-white hover:text-gray-900 transition-all">
            Notifications
            </summary>

            {/* Notification Dot */} 
            <span className="absolute top-0 right-0 block w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white pointer-events-none"></span>

            {/* Dropdown Content */}
            <ul className="menu dropdown-content absolute right-0 mt-3 bg-white text-gray-700 rounded-xl z-50 w-64 p-2 shadow-lg border border-gray-100">
            <li className="menu-title">
                <span>Notifications</span>
            </li>
            <li><Link to="/admin/notifications" className="text-sm">View all notifications</Link></li>
            </ul>

            </details>
            </div>
            {/* NOTIFICATION BUTTON */}
            
          </>
          )}
        

          <div>
            {
              location.pathname !== loginLocation && (
                <button onClick={() => handleLogout()} href="#" className="text-white hover:text-gray-900 transition-colors font-bold flex justify-evenly gap-1"><IoIosLogOut size={20}/>Log Out</button>
              )
            }
          </div>

        </div>

      </div>
    </nav>
    </header>
  )
}

