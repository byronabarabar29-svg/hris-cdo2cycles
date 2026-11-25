import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, clearAccessToken } from '../api.js'
import { ErrorBanner } from '../components/FormField.jsx'
import '../admin/admin-modal.css'

const tokenFromUrl = () => new URLSearchParams(window.location.search).get('token') || ''

/** Confirmation needs a click (not an automatic request) so mail scanners can't use up the link. */
export const ConfirmEmail = () => {
  const [token] = useState(tokenFromUrl)
  useEffect(() => {
    if (token) window.history.replaceState(null, '', window.location.pathname)
  }, [token])
  const [state, setState] = useState(token ? 'idle' : 'error')
  const [message, setMessage] = useState(token ? '' : 'This confirmation link is missing its code.')

  const confirm = async () => {
    setState('working')
    try {
      const data = await api.confirmEmail(token)
      clearAccessToken() // email change signs every session out
      setMessage(data.email)
      setState('done')
    } catch (error) {
      setMessage(error.message)
      setState('error')
    }
  }

  return (
    <main className="min-h-screen bg-(--surface-muted) flex items-center justify-center px-4 py-10">
      <section className="bg-(--surface) w-full max-w-md p-6 sm:p-10 rounded-(--radius-md) border border-(--border) flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold uppercase text-(--brand)">Confirm your email</h1>

        {(state === 'idle' || state === 'working') && (
          <>
            <p className="text-sm text-(--muted)">Confirm to start using this address for your HR Careers Portal account.</p>
            <button type="button" className="admin-modal__btn" onClick={confirm} disabled={state === 'working'}>
              {state === 'working' ? 'Confirming…' : 'Confirm email'}
            </button>
          </>
        )}

        {state === 'done' && (
          <p className="text-sm text-(--success) bg-(--success-bg) rounded-(--radius-sm) px-4 py-3" role="status">
            ✓ Your email is now {message}. Please sign in again.
          </p>
        )}

        {state === 'error' && <ErrorBanner message={message} />}

        {(state === 'done' || state === 'error') && (
          <Link to="/admin/login" className="text-sm font-bold text-(--brand) underline">
            Go to HR sign in
          </Link>
        )}
      </section>
    </main>
  )
}
