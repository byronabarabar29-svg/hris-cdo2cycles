import { useEffect, useRef, useState } from 'react'
import { LuPlus, LuRefreshCw, LuX } from 'react-icons/lu'
import { CiCircleAlert } from "react-icons/ci";
import { api } from '../../api.js'
import '../admin-modal.css'

/** Step 1 of the exam builder: choose the exam type and role (for role-based). */
export const ExamCreateModal = ({ open, onClose, onCreated, onOpenDraft }) => {
  const dialogRef = useRef(null)
  const [rolesState, setRolesState] = useState('loading')
  const [roles, setRoles] = useState([])
  const [ai, setAi] = useState({ configured: false })
  const [selectedKey, setSelectedKey] = useState('')
  const [type, setType] = useState('general')
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!open || !dialogRef.current) return undefined
    setType('general')
    if (!dialogRef.current.open) dialogRef.current.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    let active = true
    setRolesState('loading')
    setError('')

    api
      .listExamRoles()
      .then((data) => {
        if (!active) return
        setRoles(data.roles)
        setAi(data.ai || { configured: false })
        setSelectedKey((current) => current || data.roles[0]?.roleKey || '')
        setRolesState('ready')
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.message)
        setRolesState('error')
      })

    return () => {
      active = false
    }
  }, [open, reloadKey])

  const close = () => {
    if (dialogRef.current?.open) dialogRef.current.close()
    else onClose()
  }

  const selected = roles.find((role) => role.roleKey === selectedKey)
  const hasDraft = Boolean(selected?.draftId)

  const create = async () => {
    if (type === 'role' && (!selected || hasDraft)) return
    setBusy(true)
    setError('')
    try {
      const exam = await api.createExam({
        type,
        kind: type,
        role: type === 'role' ? selected?.roleLabel : null,
        roleLabel: type === 'role' ? selected?.roleLabel : undefined,
        title: title.trim() || undefined,
      })
      onCreated(exam)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <dialog
      ref={dialogRef}
      className="admin-modal exam-create-modal"
      aria-labelledby="exam-create-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) close()
      }}
    >
      <div className="admin-modal__head">
        <div>
          <p className="text-xs font-bold uppercase text-(--muted)">Exam builder</p>
          <h2 id="exam-create-title">Create exam</h2>
          <p className="admin-modal__intro">
            Choose the role this exam is for. Applicants for that role take the exam after HR
            allows access.
          </p>
        </div>
        <button type="button" className="admin-modal__close" onClick={close} aria-label="Close create exam">
          <LuX aria-hidden="true" />
        </button>
      </div>

      <div className="admin-modal__form">
        <div className="admin-modal__field">
          <label htmlFor="exam-create-kind">Exam type (required)</label>
          <select
            id="exam-create-kind"
            value={type}
            onChange={(event) => {
              setType(event.target.value)
              setError('')
            }}
          >
            <option value="general">General exam</option>
            <option value="iq">IQ exam</option>
            <option value="role">Role-based exam</option>
          </select>
        </div>
        {rolesState === 'loading' && <p className="admin-modal__intro">Loading rolesâ€¦</p>}

        {rolesState === 'error' && (
          <div role="alert" className="exam-editor__notice exam-editor__notice--error">
            <CiCircleAlert aria-hidden="true" />
            <span>{error || 'We could not load the roles.'}</span>
            <button type="button" className="exam-editor__link" onClick={() => setReloadKey((key) => key + 1)}>
              <LuRefreshCw aria-hidden="true" /> Retry
            </button>
          </div>
        )}

        {kind !== 'role' && rolesState !== 'error' && (
          <>
            <div className="admin-modal__field">
              <label htmlFor="exam-create-title-global">Exam title (optional)</label>
              <input
                id="exam-create-title-global"
                type="text"
                value={title}
                maxLength={160}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={type === 'general' ? 'General exam' : 'IQ exam'}
              />
            </div>
            {error && <p role="alert" className="m-0 text-sm text-(--danger)">{error}</p>}
            <div className="admin-modal__actions">
              <button type="button" className="admin-modal__btn admin-modal__btn--ghost" onClick={close}>Cancel</button>
              <button type="button" className="admin-modal__btn" onClick={create} disabled={busy}>
                <LuPlus aria-hidden="true" />
                {busy ? 'Creatingâ€¦' : `Create ${type === 'general' ? 'General' : 'IQ'} exam`}
              </button>
            </div>
          </>
        )}

        {type === 'role' && rolesState === 'ready' && roles.length === 0 && (
          <p className="admin-modal__intro">No roles are available yet. Post a job first, then create its exam.</p>
        )}

        {type === 'role' && rolesState === 'ready' && roles.length > 0 && (
          <>
            <div className="admin-modal__field">
              <label htmlFor="exam-create-role">Role (required)</label>
              <select
                id="exam-create-role"
                value={selectedKey}
                onChange={(event) => {
                  setSelectedKey(event.target.value)
                  setTitle('')
                  setError('')
                }}
              >
                {roles.map((role) => (
                  <option key={role.roleKey} value={role.roleKey}>
                    {role.roleLabel}
                    {role.hasPublished ? ` â€” published v${role.publishedVersion}` : ''}
                    {role.draftId ? ' â€” draft' : ''}
                  </option>
                ))}
              </select>
              {selected?.department && <p className="hint">{selected.department}</p>}
            </div>

            {hasDraft ? (
              <div className="admin-modal__summary">
                <p className="m-0">
                  A draft already exists for <strong>{selected.roleLabel}</strong>. Continue editing it instead
                  of creating another.
                </p>
                <button
                  type="button"
                  className="admin-modal__btn mt-(--space-14)"
                  onClick={() => onOpenDraft(selected.draftId)}
                >
                  Open draft
                </button>
              </div>
            ) : (
              <>
                <div className="admin-modal__field">
                  <label htmlFor="exam-create-title">Exam title (optional)</label>
                  <input
                    id="exam-create-title"
                    type="text"
                    value={title}
                    maxLength={160}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder={selected ? `${selected.roleLabel} exam` : 'e.g. Service Advisor exam'}
                  />
                  <p className="hint">Keep it short. It appears on the HR review page.</p>
                </div>

                {selected?.hasPublished && (
                  <p className="admin-modal__note">
                    This role already has a published exam. Publishing this draft replaces it for future
                    exam access. Applicants who already have exam access keep their current version.
                  </p>
                )}

                <p className="admin-modal__intro">
                  {ai.configured
                    ? 'You can write questions manually or generate a draft with AI on the next page.'
                    : 'You can write questions manually. AI generation is inactive until AI_API_KEY is set on the server.'}
                </p>

                {error && (
                  <p role="alert" className="m-0 text-sm text-(--danger)">
                    {error}
                  </p>
                )}

                <div className="admin-modal__actions">
                  <button type="button" className="admin-modal__btn admin-modal__btn--ghost" onClick={close}>
                    Cancel
                  </button>
                  <button type="button" className="admin-modal__btn" onClick={create} disabled={busy || !selected}>
                    <LuPlus aria-hidden="true" />
                    {busy ? 'Creatingâ€¦' : 'Create exam'}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </dialog>
  )
}

