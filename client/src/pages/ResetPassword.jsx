import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IoIosArrowRoundBack } from 'react-icons/io'
import logo from '../../media/images/logo.png'
import { api } from '../api.js'
import { notify } from '../utils/notify.js'
import './Login.css'

const tokenFromUrl = () => new URLSearchParams(window.location.search).get('token') || ''

export const ResetPassword = () => {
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
    return () => {
      active = false
    }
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
      navigate('/login', { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className='login-page'>
      <section className='login-card' aria-labelledby='reset-heading'>
        <div className='login-back-row'>
          <Link className='login-back' to='/login' aria-label='Back to sign in'>
            <IoIosArrowRoundBack size={30} aria-hidden='true' />
          </Link>
          <p>Back to sign in</p>
        </div>

        <div className='login-card__brand'>
          <img className='login-card__logo' src={logo} alt='CDO 2 Cycles logo' />
        </div>

        <h1 id='reset-heading' className='login-heading'>Reset password</h1>

        {loadState === 'loading' && (
          <p className='login-lead' role='status'>Checking your reset link…</p>
        )}

        {loadState === 'error' && (
          <div className='login-card__form'>
            <p className='login-error' role='alert'>{loadError}</p>
            <div className='login-actions'>
              <Link className='login-submit login-submit--link' to='/forgot-password'>Request a new link</Link>
              <Link className='login-link' to='/login'>Back to sign in</Link>
            </div>
          </div>
        )}

        {loadState === 'ready' && (
          <>
            <p className='login-lead'>Choose a new password for your account.</p>
            <form className='login-card__form' onSubmit={handleSubmit} noValidate>
              {error && <p className='login-error' role='alert'>{error}</p>}

              <fieldset className='login-field'>
                <label htmlFor='reset-password'>New password</label>
                <input
                  id='reset-password'
                  name='password'
                  type='password'
                  className='login-input'
                  autoComplete='new-password'
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-describedby='reset-password-hint'
                  required
                />
                <p className='hint' id='reset-password-hint'>At least 10 characters, with a letter and a number.</p>
              </fieldset>

              <fieldset className='login-field'>
                <label htmlFor='reset-confirm'>Confirm new password</label>
                <input
                  id='reset-confirm'
                  name='confirmPassword'
                  type='password'
                  className='login-input'
                  autoComplete='new-password'
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                />
              </fieldset>

              <div className='login-actions'>
                <button type='submit' className='login-submit' disabled={isSubmitting}>
                  {isSubmitting ? 'Saving password…' : 'Reset password'}
                </button>
                <Link className='login-link' to='/login'>Back to sign in</Link>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
