import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import logo from '../../media/images/logo.png'
import { api } from '../api.js'
import { ErrorBanner, FormField } from '../components/FormField.jsx'
import { NameFields, nameErrors } from '../admin/components/NameFields.jsx'
import { ROLE_LABELS, passwordProblem } from '../utils/roles.js'
import { notify } from '../utils/notify.js'
import '../admin/admin-modal.css'

const tokenFromUrl = () => new URLSearchParams(window.location.search).get('token') || ''

export const AcceptInvite = () => {
  const navigate = useNavigate()
  const [token] = useState(tokenFromUrl)
  const [invite, setInvite] = useState(null)
  const [loadState, setLoadState] = useState(token ? 'loading' : 'error')
  const [loadError, setLoadError] = useState(token ? '' : 'This invitation link is missing its code.')
  const [names, setNames] = useState({ firstName: '', middleName: '', lastName: '', suffix: '' })
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!token) return undefined
    // Keep the one-time code out of the address bar and browser history.
    window.history.replaceState(null, '', window.location.pathname)
    let active = true
    api
      .getInvite(token)
      .then((data) => {
        if (!active) return
        setInvite(data)
        setNames({
          firstName: data.firstName || '',
          middleName: data.middleName || '',
          lastName: data.lastName || '',
          suffix: data.suffix || '',
        })
        setLoadState('ready')
      })
      .catch((error) => {
        if (!active) return
        setLoadError(error.message)
        setLoadState('error')
      })
    return () => {
      active = false
    }
  }, [token])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')
    const nextErrors = nameErrors(names)
    const problem = passwordProblem(password)
    if (problem) nextErrors.password = problem
    if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    try {
      await api.acceptInvite({ token, ...names, password, confirmPassword })
      notify('success', 'Account ready', 'Welcome to the CDO 2 Cycles HR Careers Portal.')
      navigate('/admin/index', { replace: true })
    } catch (error) {
      setFormError(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen bg-(--surface-muted) flex items-center justify-center px-4 py-10">
      <section className="bg-(--surface) w-full max-w-xl p-6 sm:p-10 rounded-(--radius-md) border border-(--border)">
        <div className="flex justify-center mb-4">
          <img src={logo} alt="CDO 2 Cycles" className="w-20 h-20 object-contain" />
        </div>
        <h1 className="text-2xl font-extrabold uppercase text-(--brand) text-center">Set up your account</h1>

        {loadState === 'loading' && (
          <p className="text-sm text-(--muted) text-center mt-6" role="status">Checking your invitation…</p>
        )}

        {loadState === 'error' && (
          <div className="mt-6 flex flex-col gap-4">
            <ErrorBanner message={loadError} />
            <p className="text-sm text-(--muted)">Ask your RST Admin to send you a new invitation.</p>
            <Link to="/admin/login" className="text-sm font-bold text-(--brand) underline">
              Go to HR sign in
            </Link>
          </div>
        )}

        {loadState === 'ready' && invite && (
          <form className="mt-6 flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
            <p className="text-sm text-(--muted)">
              You were invited as <strong className="text-(--ink)">{ROLE_LABELS[invite.role]}</strong>. Enter your
              real full name and choose a password.
            </p>
            <ErrorBanner message={formError} />

            <FormField id="invite-email" label="Email">
              {(props) => <input {...props} type="email" value={invite.email} readOnly disabled />}
            </FormField>

            <NameFields
              idPrefix="invite"
              value={names}
              errors={errors}
              onChange={(field, value) => setNames((current) => ({ ...current, [field]: value }))}
            />

            <FormField
              id="invite-password"
              label="Password (required)"
              hint="At least 10 characters, with a letter and a number."
              error={errors.password}
            >
              {(props) => (
                <input
                  {...props}
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              )}
            </FormField>
            <FormField id="invite-confirm" label="Confirm password (required)" error={errors.confirmPassword}>
              {(props) => (
                <input
                  {...props}
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              )}
            </FormField>

            <button type="submit" className="admin-modal__btn w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Creating account…' : 'Create my account'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}
