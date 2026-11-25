import { Link } from 'react-router-dom'
import logo from '../../media/images/logo.png'

export const Navbar = () => {
  return (
    <header className='mb-5'>
      <nav className="bg-(--brand) shadow-sm fixed top-0 left-0 w-full z-50" aria-label="Main navigation">
        <div className="max-w-6xl mx-auto px-6 min-h-16 lg:min-h-20 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">

          {/* Logo and wordmark link to the careers index. */}
          <Link to="/" className="text-lg font-bold text-white tracking-tight fieldset-label">
            <img src={logo} alt="" className='max-w-20' /> CDO 2 Cycles
          </Link>

          {/* Navigation links */}
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 sm:gap-x-6 text-sm font-medium text-gray-600">
            <Link to="/" className="text-white hover:text-gray-900 transition-colors font-bold">Home</Link>
            <a href="/#why" className="text-white hover:text-gray-900 transition-colors font-bold">About</a>
            <a href="/#roles" className="text-white hover:text-gray-900 transition-colors font-bold">Careers</a>
            <a href="/#talent" className="text-white hover:text-gray-900 transition-colors font-bold">Contact</a>
            {/* <Link to="/admin/login" className="text-white hover:text-gray-900 transition-colors font-bold">HR login</Link> */}
            <Link to='/apply' className="bg-(--accent) p-2 cursor-pointer rounded-xl font-bold text-white hover:text-gray-900 transition-all">Apply Now</Link>
          </div>

        </div>
      </nav>
    </header>
  )
}
