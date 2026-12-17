import { useEffect, useRef, useState } from 'react'
import { LuFileJson, LuPlus, LuRefreshCw, LuX } from 'react-icons/lu'
import { api } from '../../api.js'
import { parseExamJson } from './examJson.js'
import '../admin-modal.css'

const EMPTY_ROLES = []

/** Create a draft exam and import a validated JSON question set into it. */
export const ExamImportModal = ({ open, onClose, onImported, onOpenDraft }) => {
  const dialogRef = useRef(null)
  const [rolesState, setRolesState] = useState('loading')
  const [roles, setRoles] = useState(EMPTY_ROLES)
  const [selectedKey, setSelectedKey] = useState('')
  const [type, setType] = useState('general')
  const [title, setTitle] = useState('')
  const [format, setFormat] = useState('')
  const [fileName, setFileName] = useState('')
  const [imported, setImported] = useState(null)
  const [busy, setBusy] = useState(false)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [createdDraft, setCreatedDraft] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!open || !dialogRef.current) return undefined
    if (!dialogRef.current.open) dialogRef.current.showModal()
    setType('general')
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    setFormat('')
    setFileName('')
    setImported(null)
    setTitle('')
    setError('')
    setCreatedDraft(null)
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    let active = true
    setRolesState('loading')

    api
      .listExamRoles()
      .then((data) => {
        if (!active) return
        const nextRoles = data.roles || EMPTY_ROLES
        setRoles(nextRoles)
        setSelectedKey((current) =>
          nextRoles.some((role) => role.roleKey === current) ? current : nextRoles[0]?.roleKey || ''
        )
        setRolesState('ready')
      })
      .catch(() => {
        if (!active) return
        setRolesState('error')
      })

    return () => {
      active = false
    }
  }, [open, reloadKey])

  const close = () => {
    if (busy) return
    if (dialogRef.current?.open) dialogRef.current.close()
    else onClose()
  }

  const selected = roles.find((role) => role.roleKey === selectedKey)
  const hasDraft = type === 'role' && Boolean(selected?.draftId)

  const readFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setFileName(file.name)
    setImported(null)
    setError('')
    if (!file.name.toLowerCase().endsWith('.json')) {
      setError('Choose a file with the .json extension.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('The JSON file is too large. Use a file smaller than 2 MB.')
      return
    }

    setReading(true)
    try {
      const parsed = parseExamJson(await file.text())
      setImported(parsed)
      setTitle((current) => current || parsed.title || '')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'We could not read this JSON file.')
    } finally {
      setReading(false)
    }
  }

  const createAndImport = async (event) => {
    event.preventDefault()
    if (!imported || busy || reading || hasDraft || (type === 'role' && (!selected || rolesState !== 'ready'))) return

    setBusy(true)
    setError('')
    let didCreateDraft = Boolean(createdDraft)
    try {
      let draft = createdDraft
      if (!draft) {
        draft = await api.createExam({
          type,
          kind: type,
          role: type === 'role' ? selected?.roleLabel : null,
          roleLabel: type === 'role' ? selected?.roleLabel : undefined,
          title: title.trim() || imported.title || (type === 'role' ? `${selected?.roleLabel} exam` : undefined),
        })
        setCreatedDraft(draft)
        didCreateDraft = true
      }

      const saved = await api.updateAdminExam(draft.id, {
        title: title.trim() || imported.title || draft.title,
        passingPercent: imported.passingPercent ?? draft.passingPercent,
        durationMinutes: imported.durationMinutes ?? draft.durationMinutes,
        questions: imported.questions,
      })
      onImported(saved)
    } catch (requestError) {
      const message = requestError instanceof Error ? requestError.message : 'We could not import this exam.'
      setError(
        didCreateDraft
          ? `The draft was created, but its questions were not saved. Your file is still selected. Try again. ${message}`
          : message
      )
    } finally {
      setBusy(false)
    }
  }

  if (!open) return null

  return (
    <dialog
      ref={dialogRef}
      className="admin-modal exam-import-modal"
      aria-labelledby="exam-import-title"
      onCancel={(event) => {
        if (busy) event.preventDefault()
      }}
      onClose={onClose}
      onClick={(event) => {
        if (!busy && event.target === dialogRef.current) close()
      }}
    >
      <div className="admin-modal__head">
        <div>
          <p className="exam-import__eyebrow">Exam builder</p>
          <h2 id="exam-import-title">Import exam</h2>
          <p className="admin-modal__intro">
            Choose a file format, then create a draft and load its questions.
          </p>
        </div>
        <button type="button" className="admin-modal__close" onClick={close} aria-label="Close import exam" disabled={busy}>
          <LuX aria-hidden="true" />
        </button>
      </div>

      <form className="admin-modal__form" onSubmit={createAndImport}>
        <fieldset className="exam-import__formats">
          <legend className="exam-import__legend">File format (required)</legend>
          <div className="exam-import__format-list">
            <button
              type="button"
              className="exam-import__format"
              aria-pressed={format === 'json'}
              disabled={busy}
              onClick={() => {
                setFormat('json')
                setError('')
              }}
            >
              <LuFileJson aria-hidden="true" />
              <span><strong>JSON</strong><small>Available</small></span>
            </button>
            <button type="button" className="exam-import__format" disabled aria-label="First TBA format unavailable">
              <span className="exam-import__format-mark" aria-hidden="true">â€”</span>
              <span><strong>TBA</strong><small>Unavailable</small></span>
            </button>
            <button type="button" className="exam-import__format" disabled aria-label="Second TBA format unavailable">
              <span className="exam-import__format-mark" aria-hidden="true">â€”</span>
              <span><strong>TBA</strong><small>Unavailable</small></span>
            </button>
          </div>
        </fieldset>

        {format === 'json' && (
          <>
            <div className="admin-modal__field">
              <label htmlFor="exam-import-file">Exam JSON file (required)</label>
              <input
                id="exam-import-file"
                type="file"
                accept=".json,application/json"
                onChange={readFile}
                disabled={busy || reading || Boolean(createdDraft)}
                aria-describedby="exam-import-file-hint"
              />
              <p id="exam-import-file-hint" className="hint">
                Choose a .json file smaller than 2 MB. It must contain 1â€“50 questions with four options each.
              </p>
            </div>

            {fileName && (
              <p className="exam-import__file-status" role={imported ? 'status' : 'note'}>
                {fileName}{imported ? ` Â· ${imported.questions.length} question${imported.questions.length === 1 ? '' : 's'} ready` : ''}
              </p>
            )}

            <div className="admin-modal__field">
              <label htmlFor="exam-import-kind">Exam type (required)</label>
              <select
                id="exam-import-kind"
                value={type}
                disabled={busy || Boolean(createdDraft)}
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

            {type === 'role' && rolesState === 'loading' && (
              <p className="admin-modal__intro" role="status">Loading rolesâ€¦</p>
            )}

            {type === 'role' && rolesState === 'error' && (
              <div role="alert" className="exam-editor__notice exam-editor__notice--error">
                <span>We could not load roles. Try again before creating a role-based exam.</span>
                <button
                  type="button"
                  className="exam-editor__link"
                  onClick={() => setReloadKey((key) => key + 1)}
                  disabled={busy || reading}
                >
                  <LuRefreshCw aria-hidden="true" /> Retry
                </button>
              </div>
            )}

            {type === 'role' && rolesState === 'ready' && roles.length === 0 && (
              <p className="admin-modal__intro">No roles are available yet. Post a job first, then import its exam.</p>
            )}

            {type === 'role' && rolesState === 'ready' && roles.length > 0 && (
              <div className="admin-modal__field">
                <label htmlFor="exam-import-role">Role (required)</label>
                <select
                  id="exam-import-role"
                  value={selectedKey}
                  disabled={busy || Boolean(createdDraft)}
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
            )}

            {hasDraft && (
              <div className="admin-modal__summary">
                <p className="m-0">
                  A draft already exists for <strong>{selected.roleLabel}</strong>. Open it and use Import JSON to update its questions.
                </p>
                <button
                  type="button"
                  className="admin-modal__btn mt-(--space-14)"
                  onClick={() => onOpenDraft(selected.draftId)}
                  disabled={busy}
                >
                  Open draft
                </button>
              </div>
            )}

            <div className="admin-modal__field">
              <label htmlFor="exam-import-title">Exam title (optional)</label>
              <input
                id="exam-import-title"
                type="text"
                value={title}
                maxLength={160}
                disabled={busy || Boolean(createdDraft)}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={type === 'role' ? `${selected?.roleLabel || 'Role'} exam` : `${type === 'general' ? 'General' : 'IQ'} exam`}
              />
              {imported?.title && <p className="hint">Imported title: {imported.title}</p>}
            </div>

            {error && <p role="alert" className="exam-import__error">{error}</p>}

            <div className="admin-modal__actions">
              <button type="button" className="admin-modal__btn admin-modal__btn--ghost" onClick={close} disabled={busy}>
                Cancel
              </button>
              <button
                type="submit"
                className="admin-modal__btn"
                disabled={
                  busy ||
                  reading ||
                  !imported ||
                  hasDraft ||
                  (type === 'role' && (!selected || rolesState !== 'ready'))
                }
              >
                <LuPlus aria-hidden="true" />
                {busy
                  ? createdDraft ? 'Importingâ€¦' : 'Creatingâ€¦'
                  : reading
                    ? 'Readingâ€¦'
                  : createdDraft ? 'Retry import' : 'Create draft and import'}
              </button>
            </div>
          </>
        )}
      </form>
    </dialog>
  )
}





