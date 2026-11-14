import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import { roles } from '../data/roles.js'
import './ApplicationForm.css'

const MAX_FILE_MB = 5

export const ApplicationForm = ({ role }) => {
  const [position, setPosition] = useState(role?.title ?? '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [status, setStatus] = useState({ type: 'idle', message: '' })
  const [submitted, setSubmitted] = useState(null)

  const isSubmitting = status.type === 'submitting'

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (password !== confirmPassword) {
      setStatus({
        type: 'error',
        message: 'Passwords do not match. Please check both password fields.',
      })
      return
    }

    const formData = new FormData(event.currentTarget)
    formData.delete('confirmPassword')
    formData.set('position', position)

    setStatus({ type: 'submitting', message: '' })

    try {
      await api.register(formData)
      setSubmitted({
        firstName: formData.get('firstName'),
        email: formData.get('email'),
        position: formData.get('position'),
      })
      setStatus({ type: 'idle', message: '' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  if (submitted) {
    return (
      <section className='application-form__success' role='status' aria-live='polite'>
        <span className='status status--success'>Application sent</span>
        <h3>Thanks, {submitted.firstName || 'there'}.</h3>
        <p>
          We received your application for <strong>{submitted.position}</strong>. We will
          review it and email you at <strong>{submitted.email}</strong> within 5 working days.
        </p>
        <p>
          You can sign in with the username and password you just created to keep your details
          up to date.
        </p>
        <div className='application-form__actions'>
          <Link className='application-form__secondary' to='/'>
            Back to careers
          </Link>
          <Link className='application-form__primary' to='/login'>
            Sign in
          </Link>
        </div>
      </section>
    )
  }

  return (
    <form className='application-form' onSubmit={handleSubmit}>
      {status.type === 'error' && (
        <p className='application-form__banner' role='alert'>
          {status.message}
        </p>
      )}

      <div className='application-form__row'>
        <div className='field'>
          <label htmlFor='apply-first-name'>
            First name <span className='note'>(required)</span>
          </label>
          <input
            id='apply-first-name'
            name='firstName'
            type='text'
            autoComplete='given-name'
            maxLength={80}
            required
          />
        </div>

        <div className='field'>
          <label htmlFor='apply-last-name'>
            Last name <span className='note'>(required)</span>
          </label>
          <input
            id='apply-last-name'
            name='lastName'
            type='text'
            autoComplete='family-name'
            maxLength={80}
            required
          />
        </div>
      </div>

      <div className='application-form__row'>
        <div className='field'>
          <label htmlFor='apply-username'>
            Username <span className='note'>(required)</span>
          </label>
          <input
            id='apply-username'
            name='username'
            type='text'
            autoComplete='username'
            minLength={3}
            maxLength={40}
            pattern='[A-Za-z0-9._-]+'
            aria-describedby='apply-username-hint'
            required
          />
          <p className='hint' id='apply-username-hint'>
            3–40 characters: letters, numbers, dots, dashes or underscores.
          </p>
        </div>

        <div className='field'>
          <label htmlFor='apply-email'>
            Email address <span className='note'>(required)</span>
          </label>
          <input
            id='apply-email'
            name='email'
            type='email'
            autoComplete='email'
            maxLength={254}
            placeholder='you@example.com'
            required
          />
        </div>
      </div>

      <div className='application-form__row'>
        <div className='field'>
          <label htmlFor='apply-password'>
            Password <span className='note'>(required)</span>
          </label>
          <input
            id='apply-password'
            name='password'
            type='password'
            autoComplete='new-password'
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby='apply-password-hint'
            required
          />
          <p className='hint' id='apply-password-hint'>
            At least 8 characters. You will use this to sign in.
          </p>
        </div>

        <div className='field'>
          <label htmlFor='apply-confirm-password'>
            Confirm password <span className='note'>(required)</span>
          </label>
          <input
            id='apply-confirm-password'
            name='confirmPassword'
            type='password'
            autoComplete='new-password'
            minLength={8}
            maxLength={128}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        </div>
      </div>

      <div className='application-form__row'>
        <div className='field'>
          <label htmlFor='apply-phone'>
            Mobile number <span className='note'>(optional)</span>
          </label>
          <input
            id='apply-phone'
            name='phone'
            type='tel'
            autoComplete='tel'
            inputMode='tel'
            maxLength={24}
            placeholder='0917 123 4567'
          />
        </div>

        <div className='field'>
          <label htmlFor='apply-position'>
            Position <span className='note'>(required)</span>
          </label>
          <select
            id='apply-position'
            name='position'
            value={position}
            onChange={(event) => setPosition(event.target.value)}
            required
          >
            <option value=''>Choose a role</option>
            {roles.map((item) => (
              <option key={item.id} value={item.title}>
                {item.title}
              </option>
            ))}
            <option value='General application'>General application</option>
          </select>
        </div>
      </div>

      <div className='application-form__row'>
        <div className='field'>
          <label htmlFor='apply-resume'>
            Résumé <span className='note'>(optional)</span>
          </label>
          <input
            id='apply-resume'
            name='resume'
            type='file'
            accept='.pdf,.doc,.docx'
            aria-describedby='apply-resume-hint'
          />
          <p className='hint' id='apply-resume-hint'>
            PDF, DOC or DOCX. Up to {MAX_FILE_MB} MB.
          </p>
        </div>

        <div className='field'>
          <label htmlFor='apply-additional-files'>
            Additional files <span className='note'>(optional)</span>
          </label>
          <input
            id='apply-additional-files'
            name='additionalFiles'
            type='file'
            accept='.pdf,.doc,.docx'
            multiple
            aria-describedby='apply-additional-files-hint'
          />
          <p className='hint' id='apply-additional-files-hint'>
            Certificates or letters. Up to 3 files, {MAX_FILE_MB} MB each.
          </p>
        </div>
      </div>

      <label className='application-form__consent' htmlFor='apply-consent'>
        <input id='apply-consent' name='consent' type='checkbox' value='yes' required />
        <span>
          I agree that CDO 2 Cycles may keep my application and files for up to 12 months to
          consider me for this and similar roles. See the{' '}
          <a href='#privacy'>privacy notice</a>.
        </span>
      </label>

      <div className='application-form__actions'>
        <Link className='application-form__secondary' to='/'>
          Cancel
        </Link>
        <button type='submit' className='application-form__primary' disabled={isSubmitting}>
          {isSubmitting ? 'Sending application…' : 'Send application'}
        </button>
      </div>
    </form>
  )
}
