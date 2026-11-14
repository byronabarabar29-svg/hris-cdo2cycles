import React, { useEffect, useState } from 'react'
import logo from '../../media/images/logo.png'
import { useLocation, useNavigate } from 'react-router-dom'
import { api, getAccessToken, setAccessToken } from '../api.js'

export const AdminLogin = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Only follow in-app admin paths; anything else (including "//host" or
  // "/\host" style URLs) falls back to the admin home.
  const requestedPath = location.state?.from
  const redirectTarget =
    typeof requestedPath === 'string' &&
    /^\/admin(\/[A-Za-z0-9._~\-/]*)?$/.test(requestedPath)
      ? requestedPath
      : '/admin/index'

  // Already signed in as an admin? Skip the form.
  useEffect(() => {
    if (!getAccessToken()) return undefined

    let cancelled = false

    api
      .me()
      .then(({ user }) => {
        if (!cancelled && user?.role === 'admin') {
          navigate('/admin/index', { replace: true })
        }
      })
      .catch(() => {
        // Expired token; the form below handles sign in.
      })

    return () => {
      cancelled = true
    }
  }, [navigate])

  const handleLogin = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const data = await api.login({ username: identifier.trim(), password })

      if (data.user?.role !== 'admin') {
        // Clear the applicant session so the admin portal stays clean.
        await api.logout().catch(() => {})
        setError('This account does not have admin access.')
        return
      }

      setAccessToken(data.accessToken)
      navigate(redirectTarget, { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4 py-10">

      <section className="bg-white w-full max-w-md p-8 sm:p-10 rounded-2xl shadow-xl border border-gray-100">

        {/* Logo */}
        <div className="flex justify-center mb-5">
          <img
            src={logo}
            alt="CDO 2 Cycles Logo"
            className="w-28 h-28 object-contain"
          />
        </div>

        {/* Heading */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-gray-800">
            Admin Portal
          </h1>
          <p className="text-sm text-gray-500 mt-2">
            Welcome back! Please enter your credentials.
          </p>
        </div>

        {/* Login Form */}
        <form className="space-y-5" onSubmit={handleLogin}>

          {error && (
            <p
              className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3"
              role="alert"
            >
              {error}
            </p>
          )}

          {/* Username */}
          <div>
            <label htmlFor="admin-username" className="block text-sm font-semibold text-gray-700 mb-2">
              Username or email
            </label>

            <input
              id="admin-username"
              type="text"
              placeholder="Enter your admin username"
              name='username'
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:-(--brand) focus:-(--brand-soft) transition"
              required
            />
          </div>

          {/* Password */}
          <div>
            <label htmlFor="admin-password" className="block text-sm font-semibold text-gray-700 mb-2">
              Password
            </label>

            <input
              id="admin-password"
              type="password"
              placeholder="Enter your admin password"
              name='password'
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-lg border border-gray-300 outline-none focus:ring-2 focus:-(--brand) focus:-(--brand-soft) transition"
              required
            />
          </div>

          {/* Forgot Password */}
          <div className="flex justify-end">
            <a
              href="#"
              className="text-sm text-(--brand) hover:text-(--brand-deep)font-medium"
            >
              Forgot Password?
            </a>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-(--brand) hover:bg-(--brand-deep) text-white font-semibold py-3 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Signing in…' : 'Sign In'}
          </button>

        </form>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-xs text-gray-400">
            Authorized personnel only
          </p>
          <p className="text-xs text-gray-400 mt-1">
            © {new Date().getFullYear()} CDO 2 Cycles
          </p>
        </div>

      </section>
    </div>
  )
}
