import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Swal from 'sweetalert2'
import { api } from '../../api.js'
import { SkeletonList } from '../../components/SkeletonList.jsx'
import { ErrorBanner, FormField } from '../../components/FormField.jsx'
import { StaffAvatar } from '../../components/StaffAvatar.jsx'
import { DatePicker } from '../../components/DatePicker.jsx'
import { useSession } from '../../layout/SessionGuard.jsx'
import { NameFields, nameErrors } from '../components/NameFields.jsx'
import {
  ROLE_LABELS,
  STAFF_STATUS_LABELS,
  assignableRoles,
  canManage,
  formatDate,
  fullName,
  toDateInput,
} from '../../utils/roles.js'
import { notify } from '../../utils/notify.js'
import '../admin-modal.css'

const STATUS_CLASS = { invited: 'status--warning', active: 'status--success', disabled: '' }
const EMPTY_INVITE = { firstName: '', middleName: '', lastName: '', suffix: '', email: '', role: '', dateHired: '' }

/** Native <dialog>: Esc closes, focus is trapped by the browser and returned to the trigger. */
function useDialog() {
  const ref = useRef(null)
  const trigger = useRef(null)
  return {
    ref,
    open(event) {
      trigger.current = event?.currentTarget || null
      ref.current?.showModal()
    },
    close: () => ref.current?.close(),
    onClose() {
      if (trigger.current && document.contains(trigger.current)) trigger.current.focus()
    },
  }
}

const confirmAction = (title, text, confirmButtonText) =>
  Swal.fire({ icon: 'warning', title, text, showCancelButton: true, confirmButtonText, cancelButtonText: 'Cancel' })
    .then((result) => result.isConfirmed)

const InviteDialog = ({ dialog, actor, onInvited }) => {
  const roles = assignableRoles(actor)
  const [form, setForm] = useState({ ...EMPTY_INVITE, role: roles.at(-1) || '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }))

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    const nextErrors = nameErrors(form)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address, like ana.cruz@cdo2cycles.com.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return
    setSaving(true)
    try {
      const staff = await api.inviteStaff({ ...form, email: form.email.trim() })
      onInvited(staff)
      dialog.close()
      setForm({ ...EMPTY_INVITE, role: roles.at(-1) || '' })
      notify('success', 'Invitation sent', `We emailed ${staff.email} a link to set up their account.`)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog ref={dialog.ref} className="admin-modal" aria-labelledby="invite-title" onClose={dialog.onClose}>
      <div className="admin-modal__head">
        <h2 id="invite-title">Invite staff</h2>
        <button type="button" className="admin-modal__close" onClick={dialog.close} aria-label="Close invite dialog">
          ×
        </button>
      </div>
      <p className="admin-modal__intro">
        They get an email with a one-time link (valid for 7 days) to enter their full name and set a password.
      </p>
      <form className="admin-modal__form" onSubmit={submit} noValidate>
        <ErrorBanner message={formError} />
        <NameFields idPrefix="invite-new" value={form} errors={errors} onChange={set} />
        <FormField id="invite-new-email" label="Email (required)" error={errors.email}>
          {(props) => (
            <input
              {...props}
              type="email"
              autoComplete="off"
              maxLength={254}
              value={form.email}
              onChange={(event) => set('email', event.target.value)}
            />
          )}
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="invite-new-role" label="Role (required)">
            {(props) => (
              <select {...props} value={form.role} onChange={(event) => set('role', event.target.value)}>
                {roles.map((role) => (
                  <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                ))}
              </select>
            )}
          </FormField>
          <FormField id="invite-new-hired" label="Date hired (optional)">
            {(props) => (
              <DatePicker {...props} value={form.dateHired} onChange={(dateHired) => set('dateHired', dateHired)} />
            )}
          </FormField>
        </div>
        <div className="admin-modal__actions">
          <button type="button" className="admin-modal__btn admin-modal__btn--ghost" onClick={dialog.close}>
            Cancel
          </button>
          <button type="submit" className="admin-modal__btn" disabled={saving}>
            {saving ? 'Sending…' : 'Send invitation'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

const EditDialog = ({ dialog, actor, target, onSaved }) => {
  const [form, setForm] = useState({ role: '', dateHired: '' })
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (target) setForm({ role: target.role, dateHired: toDateInput(target.dateHired) })
    setFormError('')
  }, [target])

  if (!target) return <dialog ref={dialog.ref} className="admin-modal" onClose={dialog.onClose} />

  const self = target.id === actor?.id
  const manageable = canManage(actor, target)
  const roleOptions = manageable ? assignableRoles(actor) : [target.role]

  const submit = async (event) => {
    event.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      const patch = { dateHired: form.dateHired }
      if (manageable && form.role !== target.role) patch.role = form.role
      const staff = await api.updateStaff(target.id, patch)
      onSaved(staff)
      dialog.close()
      notify('success', 'Changes saved', `${fullName(staff)} was updated.`)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog ref={dialog.ref} className="admin-modal" aria-labelledby="edit-staff-title" onClose={dialog.onClose}>
      <div className="admin-modal__head">
        <h2 id="edit-staff-title">Edit {fullName(target)}</h2>
        <button type="button" className="admin-modal__close" onClick={dialog.close} aria-label="Close edit dialog">
          ×
        </button>
      </div>
      <form className="admin-modal__form" onSubmit={submit} noValidate>
        <ErrorBanner message={formError} />
        <FormField
          id="edit-staff-role"
          label="Role"
          hint={
            manageable
              ? undefined
              : self
                ? 'You cannot change your own role.'
                : target.role === actor?.role
                  ? `Only a more senior ${ROLE_LABELS[target.role]} can change this.`
                  : 'Only a higher role can change this.'
          }
        >
          {(props) => (
            <select
              {...props}
              disabled={!manageable}
              value={form.role}
              onChange={(event) => setForm((f) => ({ ...f, role: event.target.value }))}
            >
              {roleOptions.map((role) => (
                <option key={role} value={role}>{ROLE_LABELS[role]}</option>
              ))}
            </select>
          )}
        </FormField>
        <FormField id="edit-staff-hired" label="Date hired (optional)">
          {(props) => (
            <DatePicker
              {...props}
              value={form.dateHired}
              onChange={(dateHired) => setForm((f) => ({ ...f, dateHired }))}
            />
          )}
        </FormField>
        <div className="admin-modal__actions">
          <button type="button" className="admin-modal__btn admin-modal__btn--ghost" onClick={dialog.close}>
            Cancel
          </button>
          <button type="submit" className="admin-modal__btn" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

const StaffRow = ({ staff, actor, highlighted, onEdit, onChanged, onRemoved }) => {
  const [busy, setBusy] = useState(false)
  const rowRef = useRef(null)
  // Arriving from header search: bring this person into view.
  useEffect(() => {
    if (highlighted) rowRef.current?.scrollIntoView({ block: 'center' })
  }, [highlighted])
  const self = staff.id === actor?.id
  const manageable = canManage(actor, staff)
  const canEdit = manageable || actor?.role === 'sudo'
  const name = fullName(staff)

  const run = async (work) => {
    setBusy(true)
    try {
      await work()
    } catch (error) {
      notify('error', 'That did not work', error.message)
    } finally {
      setBusy(false)
    }
  }

  const resend = () =>
    run(async () => {
      onChanged(await api.resendInvite(staff.id))
      notify('success', 'Invitation sent again', `A new link was emailed to ${staff.email}. The old link no longer works.`)
    })

  const revoke = () =>
    run(async () => {
      if (!(await confirmAction(`Revoke invitation for ${name}?`, 'Their invitation link will stop working.', 'Revoke invitation'))) return
      await api.revokeInvite(staff.id)
      onRemoved(staff.id)
    })

  const toggleStatus = () =>
    run(async () => {
      const disabling = staff.status === 'active'
      if (disabling && !(await confirmAction(`Disable ${name}?`, 'They will be signed out and cannot sign in until enabled again.', 'Disable account'))) return
      onChanged(await api.updateStaff(staff.id, { status: disabling ? 'disabled' : 'active' }))
    })

  const actionClass = 'admin-modal__btn admin-modal__btn--ghost'

  return (
    <li
      ref={rowRef}
      id={`staff-${staff.id}`}
      aria-current={highlighted ? 'true' : undefined}
      className={`grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)] gap-3 lg:gap-4 items-center p-4 border-b border-(--border) last:border-b-0 ${
        highlighted ? 'bg-(--info-bg) shadow-[inset_4px_0_0_var(--brand)]' : ''
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <StaffAvatar variant={staff.avatar} size="sm" />
        <div className="min-w-0">
          <p className="font-bold truncate">
            {name}
            {self && <span className="text-(--muted) font-normal"> (you)</span>}
          </p>
          <p className="text-sm text-(--muted) truncate">{staff.email}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <span className="status status--info">{ROLE_LABELS[staff.role]}</span>
        <span className={`status ${STATUS_CLASS[staff.status] || ''}`}>{STAFF_STATUS_LABELS[staff.status]}</span>
      </div>
      <p className="text-sm">
        <span className="lg:sr-only text-(--muted)">Date hired: </span>
        {staff.dateHired ? formatDate(staff.dateHired) : <span className="text-(--muted)">Not set</span>}
      </p>
      <div className="flex flex-wrap gap-2 lg:justify-end">
        {canEdit && (
          <button type="button" className={actionClass} onClick={(event) => onEdit(staff, event)} disabled={busy}>
            Edit<span className="sr-only"> {name}</span>
          </button>
        )}
        {manageable && staff.status === 'invited' && (
          <>
            <button type="button" className={actionClass} onClick={resend} disabled={busy}>
              Resend invite<span className="sr-only"> to {name}</span>
            </button>
            <button type="button" className="admin-modal__btn admin-modal__btn--danger" onClick={revoke} disabled={busy}>
              Revoke<span className="sr-only"> invitation for {name}</span>
            </button>
          </>
        )}
        {manageable && staff.status !== 'invited' && (
          <button
            type="button"
            className={staff.status === 'active' ? 'admin-modal__btn admin-modal__btn--danger' : actionClass}
            onClick={toggleStatus}
            disabled={busy}
          >
            {staff.status === 'active' ? 'Disable' : 'Enable'}<span className="sr-only"> {name}</span>
          </button>
        )}
      </div>
    </li>
  )
}

export const AdminStaff = () => {
  const { user: actor } = useSession()
  const highlightId = useSearchParams()[0].get('highlight')
  const [staff, setStaff] = useState([])
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [editTarget, setEditTarget] = useState(null)
  const inviteDialog = useDialog()
  const editDialog = useDialog()

  useEffect(() => {
    let active = true
    setLoadState('loading')
    api
      .listAdmins(`?page=${page}&limit=50`)
      .then((data) => {
        if (!active) return
        setStaff(data.items || data)
        setPages(data.pages || 1)
        setTotal(data.total ?? (data.items || data).length)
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
  }, [reloadKey, page])

  const replace = (updated) => setStaff((list) => list.map((item) => (item.id === updated.id ? updated : item)))

  const openEdit = (target, event) => {
    setEditTarget(target)
    editDialog.open(event)
  }

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32) flex flex-col gap-(--space-24)">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">Staff</h1>
          <p className="text-sm text-(--muted) mt-1">
            Sudo › RST Admin › RST Staff. You can manage lower roles, and people in your own role who joined after you.
          </p>
        </div>
        <button type="button" className="admin-modal__btn" onClick={inviteDialog.open}>
          Invite staff
        </button>
      </div>

      {loadState === 'loading' && <SkeletonList framed rows={4} label="Loading staff…" />}

      {loadState === 'error' && (
        <div className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-5 flex flex-col gap-3">
          <ErrorBanner message={`We could not load the staff list. ${loadError}`} />
          <div>
            <button type="button" className="admin-modal__btn" onClick={() => setReloadKey((key) => key + 1)}>
              Try again
            </button>
          </div>
        </div>
      )}

      {loadState === 'ready' && (
        <section aria-label="Staff list" className="bg-(--surface) border border-(--border) rounded-(--radius-md)">
          <div
            aria-hidden="true"
            className="hidden lg:grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)] gap-4 px-4 py-3 border-b border-(--border) text-sm font-bold text-(--muted)"
          >
            <span>Name</span>
            <span>Role and status</span>
            <span>Date hired</span>
            <span className="text-right">Actions</span>
          </div>
          {staff.length === 0 ? (
            <p className="p-4 text-sm text-(--muted)">No staff yet. Invite your first team member.</p>
          ) : (
            <ul>
              {staff.map((item) => (
                <StaffRow
                  key={item.id}
                  staff={item}
                  actor={actor}
                  highlighted={item.id === highlightId}
                  onEdit={openEdit}
                  onChanged={replace}
                  onRemoved={(id) => setStaff((list) => list.filter((entry) => entry.id !== id))}
                />
              ))}
            </ul>
          )}
          {pages > 1 && (
            <nav aria-label="Staff pages" className="flex items-center justify-between gap-3 border-t border-(--border) px-4 py-3">
              <span className="text-sm text-(--muted)">Page {page} of {pages} · {total} staff</span>
              <div className="flex gap-2">
                <button type="button" className="admin-modal__btn" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>Previous</button>
                <button type="button" className="admin-modal__btn" onClick={() => setPage((current) => Math.min(pages, current + 1))} disabled={page >= pages}>Next</button>
              </div>
            </nav>
          )}
        </section>
      )}

      <InviteDialog dialog={inviteDialog} actor={actor} onInvited={(item) => setStaff((list) => [...list, item])} />
      <EditDialog dialog={editDialog} actor={actor} target={editTarget} onSaved={replace} />
    </div>
  )
}
