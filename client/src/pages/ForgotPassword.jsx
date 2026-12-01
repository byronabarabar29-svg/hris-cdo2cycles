import { useState } from 'react'
import { Link } from 'react-router-dom'
import { IoIosArrowRoundBack } from 'react-icons/io'
import logo from '../../media/images/logo.png'
import { api } from '../api.js'
import './Login.css'

export const ForgotPassword = () => {
  const [identifier, setIdentifier] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')

    const value = identifier.trim()
    if (!value) {
      setError('Enter the email or mobile number you used for your account.')
      return
    }

    setIsSubmitting(true)
    try {
      const data = await api.forgotPassword({ identifier: value })
      setMessage(data.message || 'If an account matches the details you entered, we sent a password reset link.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className='login-page'>
      <section className='login-card' aria-labelledby='forgot-heading'>
        <div className='login-back-row'>
          <Link className='login-back' to='/login' aria-label='Back to sign in'>
            <IoIosArrowRoundBack size={30} aria-hidden='true' />
          </Link>
          <p>Back to sign in</p>
        </div>

        <div className='login-card__brand'>
          <img className='login-card__logo' src={logo} alt='CDO 2 Cycles logo' />
        </div>

        <h1 id='forgot-heading' className='login-heading'>Forgot password</h1>
        <p className='login-lead'>
          Enter the email address or mobile number on your account. We’ll send a link to reset your password.
        </p>

        <form className='login-card__form' onSubmit={handleSubmit} noValidate>
          {error && <p className='login-error' role='alert'>{error}</p>}
          {message && <p className='login-success' role='status'>{message}</p>}

          <fieldset className='login-field'>
            <label htmlFor='forgot-identifier'>Email or mobile number</label>
            <input
              id='forgot-identifier'
              name='identifier'
              type='text'
              className='login-input'
              placeholder='you@example.com or 0917 123 4567'
              autoComplete='username'
              inputMode='email'
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              required
            />
          </fieldset>

          <div className='login-actions'>
            <button type='submit' className='login-submit' disabled={isSubmitting}>
              {isSubmitting ? 'Sending link…' : 'Send reset link'}
            </button>
            <Link className='login-link' to='/login'>Back to sign in</Link>
          </div>
        </form>
      </section>
    </div>
  )
}
