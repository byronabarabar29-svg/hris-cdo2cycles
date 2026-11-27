import { useEffect, useState } from 'react'
import { api } from '../../api.js'
import { ErrorBanner, FormField } from '../../components/FormField.jsx'
import { StaffAvatar } from '../../components/StaffAvatar.jsx'
import { NameFields, nameErrors } from '../components/NameFields.jsx'
import { ROLE_LABELS, formatDate, fullName, passwordProblem } from '../../utils/roles.js'
import { notify } from '../../utils/notify.js'
import '../admin-modal.css'

export const PROFILE_EVENT = 'staff-profile-updated'
const announce = (user) => window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: user }))

const card = 'bg-(--surface) border border-(--border) rounded-(--radius-md) p-4 sm:p-6 flex flex-col gap-5'
const cardTitle = 'text-lg font-extrabold uppercase text-(--brand)'

const AvatarPicker = ({ value, onChange }) => (
  <fieldset className="flex flex-col gap-2">
    <legend className="text-sm font-bold text-(--ink) mb-1">Avatar</legend>
    <div className="flex flex-wrap gap-4">
      {[
        { value: 'male', label: 'Male avatar' },
        { value: 'female', label: 'Female avatar' },
      ].map((option) => (
        <label
          key={option.value}
          className={`flex items-center gap-3 min-h-11 px-3 py-2 rounded-(--radius-md) border cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-(--brand) has-[:focus-visible]:outline-offset-2 ${
            value === option.value ? 'border-2 border-(--brand) bg-(--info-bg)' : 'border-(--border)'
          }`}
        >
          <input
            type="radio"
            name="avatar"
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          <StaffAvatar variant={option.value} size="sm" />
          <span className="text-sm font-bold">
            {option.label}
            {value === option.value && <span className="sr-only"> (selected)</span>}
          </span>
          {value === option.value && <span aria-hidden="true" className="text-(--brand)">✓</span>}
        </label>
      ))}
    </div>
    <p className="text-sm text-(--muted)">Photo upload is coming later.</p>
  </fieldset>
)

const ProfileCard = ({ account, onSaved }) => {
  const [form, setForm] = useState({
    firstName: account.firstName || '',
    middleName: account.middleName || '',
    lastName: account.lastName || '',
    suffix: account.suffix || '',
    avatar: account.avatar || 'male',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const save = async (event) => {
    event.preventDefault()
    setFormError('')
    const nextErrors = nameErrors(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setSaving(true)
    try {
      const user = await api.updateMyAccount(form)
      onSaved(user)
      announce(user)
      notify('success', 'Profile saved', 'Your name and avatar were updated.')
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className={card} onSubmit={save} noValidate aria-labelledby="profile-title">
      <h2 id="profile-title" className={cardTitle}>Profile</h2>
      <ErrorBanner message={formError} />
      <AvatarPicker value={form.avatar} onChange={(avatar) => setForm((f) => ({ ...f, avatar }))} />
      <NameFields
        idPrefix="me"
        value={form}
        errors={errors}
        onChange={(field, value) => setForm((f) => ({ ...f, [field]: value }))}
      />
      <div>
        <button type="submit" className="admin-modal__btn" disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}

const EmailCard = ({ account, pendingEmail, onPending }) => {
  const [newEmail, setNewEmail] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
      setFormError('Enter a valid email address, like juan.delacruz@gmail.com.')
      return
    }
    setSaving(true)
    try {
      const data = await api.changeMyEmail({ newEmail: newEmail.trim(), currentPassword })
      onPending(data.pendingEmail)
      setNewEmail('')
      setCurrentPassword('')
      notify('success', 'Check your inbox', `We sent a confirmation link to ${data.pendingEmail}.`)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className={card} onSubmit={submit} noValidate aria-labelledby="email-title">
      <h2 id="email-title" className={cardTitle}>Email</h2>
      <p className="text-sm">
        Current email: <strong>{account.email}</strong>
      </p>
      {pendingEmail && (
        <p className="text-sm text-(--warning) bg-(--warning-bg) rounded-(--radius-sm) px-4 py-3" role="status">
          Waiting for confirmation: {pendingEmail}. Open the link we emailed to finish the change.
        </p>
      )}
      <ErrorBanner message={formError} />
      <FormField id="me-new-email" label="New email (required)">
        {(props) => (
          <input
            {...props}
            type="email"
            autoComplete="email"
            maxLength={254}
            value={newEmail}
            onChange={(event) => setNewEmail(event.target.value)}
          />
        )}
      </FormField>
      <FormField id="me-email-password" label="Current password (required)" hint="We ask for it to protect your account.">
        {(props) => (
          <input
            {...props}
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        )}
      </FormField>
      <div>
        <button type="submit" className="admin-modal__btn" disabled={saving || !newEmail || !currentPassword}>
          {saving ? 'Sending…' : 'Send confirmation link'}
        </button>
      </div>
    </form>
  )
}

const PasswordCard = () => {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    const nextErrors = {}
    const problem = passwordProblem(form.newPassword)
    if (problem) nextErrors.newPassword = problem
    if (form.newPassword !== form.confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setSaving(true)
    try {
      await api.changeMyPassword(form)
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' })
      notify('success', 'Password changed', 'Your other sessions were signed out.')
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className={card} onSubmit={submit} noValidate aria-labelledby="password-title">
      <h2 id="password-title" className={cardTitle}>Password</h2>
      <ErrorBanner message={formError} />
      <FormField id="me-current-password" label="Current password (required)">
        {(props) => (
          <input {...props} type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} />
        )}
      </FormField>
      <FormField
        id="me-new-password"
        label="New password (required)"
        hint="At least 10 characters, with a letter and a number."
        error={errors.newPassword}
      >
        {(props) => (
          <input {...props} type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} />
        )}
      </FormField>
      <FormField id="me-confirm-password" label="Confirm new password (required)" error={errors.confirmPassword}>
        {(props) => (
          <input {...props} type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} />
        )}
      </FormField>
      <div>
        <button type="submit" className="admin-modal__btn" disabled={saving || !form.currentPassword}>
          {saving ? 'Changing…' : 'Change password'}
        </button>
      </div>
    </form>
  )
}

export const AdminAccount = () => {
  const [account, setAccount] = useState(null)
  const [pendingEmail, setPendingEmail] = useState('')
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoadState('loading')
    api
      .getMyAccount()
      .then((data) => {
        if (!active) return
        setAccount(data)
        setPendingEmail(data.pendingEmail || '')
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
  }, [reloadKey])

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32) flex flex-col gap-(--space-24)">
      <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">My account</h1>

      {loadState === 'loading' && <p className="text-sm text-(--muted)" role="status">Loading your account…</p>}

      {loadState === 'error' && (
        <div className={card}>
          <ErrorBanner message={`We could not load your account. ${loadError}`} />
          <div>
            <button type="button" className="admin-modal__btn" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </button>
          </div>
        </div>
      )}

      {loadState === 'ready' && account && (
        <>
          <section className={`${card} sm:flex-row sm:items-center`} aria-label="Account summary">
            <StaffAvatar variant={account.avatar} size="lg" />
            <div className="flex flex-col gap-1">
              <p className="text-xl font-bold">{fullName(account)}</p>
              <p className="text-sm">
                <span className="status status--info">{ROLE_LABELS[account.role]}</span>
              </p>
              <p className="text-sm text-(--muted)">
                Date hired: {account.dateHired ? formatDate(account.dateHired) : 'Not set yet'}
                <span className="block">Set by Sudo or RST Admin.</span>
              </p>
            </div>
          </section>
          <ProfileCard account={account} onSaved={setAccount} />
          <EmailCard account={account} pendingEmail={pendingEmail} onPending={setPendingEmail} />
          <PasswordCard />
        </>
      )}
    </div>
  )
}
