import React, { useState } from 'react'
import logo from '../../media/images/logo.png'
import './Login.css'
import { IoIosArrowRoundBack } from "react-icons/io";
import { Link, useNavigate } from 'react-router-dom';
import { api, setAccessToken } from '../api.js'
import { notify } from '../utils/notify.js'
import { isStaff } from '../utils/roles.js'


export const Login = () => {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const goBack = () =>{
    navigate(-1)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const data = await api.login({ username, password })
      setAccessToken(data.accessToken)
      notify('success', 'Signed in', 'Welcome back!')
      if (isStaff(data.user)) navigate('/admin/index')
      else navigate(`/user/${data.user.id}/index`)
    } catch (requestError) {
      setError(requestError.message)
      notify('error', 'Sign in failed', requestError.message)
    } finally {
      setIsSubmitting(false)
    }
  }


  return (
    <div className='login-page'>

      <section className='login-card' aria-labelledby='login-heading'>

        <div className='login-back-row'>
          <button
            type='button'
            className='login-back'
            onClick={goBack}
            aria-label='Go back'
          >
            <IoIosArrowRoundBack onClick={() => navigate(-1)} size={30} aria-hidden='true' />
          </button>
          <p>Go Back</p>
        </div>

        <div className='login-card__brand'>
          <img className='login-card__logo' src={logo} alt='CDO 2 Cycles logo' />
        </div>

        <h1 id='login-heading' className='login-heading'>Sign in</h1>

        <form className='login-card__form' onSubmit={handleSubmit}>
          {error && <p className='login-error' role='alert'>{error}</p>}

          <fieldset className='login-field'>
            <label htmlFor='username'>Username</label>
            <input
              id='username'
              name='username'
              type='text'
              className='login-input'
              placeholder='Enter your username'
              autoComplete='username'
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </fieldset>
          <fieldset className='login-field'>
            <label htmlFor='password'>Password</label>
            <input
              id='password'
              name='password'
              type='password'
              className='login-input'
              placeholder='Enter your password'
              autoComplete='current-password'
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </fieldset>

          <div className='login-actions'>
            <button type='submit' className='login-submit' disabled={isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Login'}
            </button>
            <Link className='login-link' to='/forgot-password'>Forgot password?</Link>
          </div>
        </form>


      </section>
    </div>
  )
}
