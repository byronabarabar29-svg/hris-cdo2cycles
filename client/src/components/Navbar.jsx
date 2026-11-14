import React from 'react'
import { Link } from 'react-router-dom'
import logo from '../../media/images/logo.png'

export const Navbar = () => {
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
          <a href="#" className="text-white hover:text-gray-900 transition-colors font-bold">Home</a>
          <a href="#" className="text-white hover:text-gray-900 transition-colors font-bold">About</a>
          <a href="#" className="text-white hover:text-gray-900 transition-colors font-bold">Careers</a>
          <a href="#" className="text-white hover:text-gray-900 transition-colors font-bold">Contact</a>
          <Link to='/apply' className=" bg-(--accent) p-2 cursor-pointer rounded-xl font-bold text-white hover:text-gray-900 transition-all" >Apply Now</Link>
        </div>

      </div>
    </nav>
    </header>
  )
}

