import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import logo from '../../media/images/logo.png'
import { api } from '../api.js'
import { ErrorBanner } from '../components/FormField.jsx'
import { notify } from '../utils/notify.js'
import './admin-modal.css'

const tokenFromUrl = () => new URLSearchParams(window.location.search).get('token') || ''

export const AdminResetPassword = () => {
  const navigate = useNavigate()
  const [token] = useState(tokenFromUrl)
  const [loadState, setLoadState] = useState(token ? 'loading' : 'error')
  const [loadError, setLoadError] = useState(token ? '' : 'This password reset link is missing its code.')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!token) return undefined
    window.history.replaceState(null, '', window.location.pathname)
    let active = true
    api.getPasswordReset(token)
      .then(() => {
        if (active) setLoadState('ready')
      })
      .catch((requestError) => {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
      })
    return () => { active = false }
  }, [token])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    if (password.length < 10) {
      setError('Password must be at least 10 characters.')
      return
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError('Password must include at least one letter and one number.')
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      await api.resetPassword({ token, password, confirmPassword })
      notify('success', 'Password reset', 'Your password was changed. You can sign in now.')
      navigate('/admin/login', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-surface-muted flex items-center justify-center px-4 py-10">
      <section className="bg-surface w-full max-w-md p-6 sm:p-10 rounded-radius-md border border-border">
        <div className="flex justify-center mb-4">
          <img src={logo} alt="CDO 2 Cycles" className="w-20 h-20 object-contain" />
        </div>
        <h1 className="text-2xl font-extrabold uppercase text-brand text-center">Reset password</h1>

        {loadState === 'loading' && (
          <p className="text-sm text-muted text-center mt-6" role="status">Checking your reset link…</p>
        )}

        {loadState === 'error' && (
          <div className="mt-6 flex flex-col gap-4">
            <ErrorBanner message={loadError} />
            <Link to="/admin/forgot-password" className="text-sm font-bold text-brand underline">
              Request a new link
            </Link>
            <Link to="/admin/login" className="text-sm font-bold text-brand underline">
              Back to HR sign in
            </Link>
          </div>
        )}

        {loadState === 'ready' && (
          <form className="mt-6 flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
            <p className="text-sm text-muted">Choose a new password for your HR account.</p>
            <ErrorBanner message={error} />

            <div className="admin-modal__field">
              <label htmlFor="admin-reset-password">New password</label>
              <input
                id="admin-reset-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-describedby="admin-reset-password-hint"
                required
              />
              <p className="hint" id="admin-reset-password-hint">At least 10 characters, with a letter and a number.</p>
            </div>

            <div className="admin-modal__field">
              <label htmlFor="admin-reset-confirm">Confirm new password</label>
              <input
                id="admin-reset-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </div>

            <button type="submit" className="admin-modal__btn w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Saving password…' : 'Reset password'}
            </button>
            <Link to="/admin/login" className="text-sm font-bold text-brand underline text-center">
              Back to HR sign in
            </Link>
          </form>
        )}
      </section>
    </main>
  )
}
