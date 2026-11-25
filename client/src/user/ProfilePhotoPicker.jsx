import { useEffect, useRef, useState } from 'react'
import { IoIosCamera } from 'react-icons/io'
import { api } from '../api.js'
import { notify } from '../utils/notify.js'
import './ProfilePhotoPicker.css'

const MAX_FILE_MB = 2
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const initialsOf = (user) =>
  `${user?.firstName?.charAt(0) || ''}${user?.lastName?.charAt(0) || ''}`.toUpperCase() || 'CD'

// Shared by the dashboard and the credentials page. The image is fetched with
// the auth token and shown as an object URL because uploads are not public.
export const ProfilePhotoPicker = ({ user, onUpdated }) => {
  const inputRef = useRef(null)
  const [savedUrl, setSavedUrl] = useState('')
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let url = ''
    if (!user?.id || !user?.profilePicture) {
      setSavedUrl('')
      return () => {
        active = false
      }
    }

    api
      .getProfilePhoto(user.id)
      .then((blob) => {
        if (!active) return
        url = URL.createObjectURL(blob)
        setSavedUrl(url)
      })
      .catch(() => {
        if (active) setSavedUrl('')
      })

    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [user?.id, user?.profilePicture])

  useEffect(() => {
    if (!file) {
      setPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const chooseFile = (event) => {
    const chosen = event.target.files?.[0]
    event.target.value = ''
    if (!chosen) return
    if (!ALLOWED_TYPES.includes(chosen.type)) {
      setFile(null)
      setError('Choose a JPG, PNG or WEBP image.')
      return
    }
    if (chosen.size > MAX_FILE_MB * 1024 * 1024) {
      setFile(null)
      setError(`Choose an image smaller than ${MAX_FILE_MB} MB.`)
      return
    }
    setError('')
    setFile(chosen)
  }

  const uploadPhoto = async () => {
    if (!file || !user?.id) return
    setBusy(true)
    setError('')
    try {
      const updated = await api.uploadProfilePhoto(user.id, file)
      setFile(null)
      onUpdated?.(updated)
      notify('success', 'Photo updated', 'Your profile picture was saved.')
    } catch (requestError) {
      setError(requestError.message)
      notify('error', 'Could not update photo', requestError.message)
    } finally {
      setBusy(false)
    }
  }

  const shownImage = previewUrl || savedUrl

  return (
    <div className="photo-picker">
      <div className="user-avatar" aria-hidden="true">
        {shownImage ? <img src={shownImage} alt="" /> : <span>{initialsOf(user)}</span>}
      </div>
      <div className="photo-picker__body">
        <p className="photo-picker__title">Profile picture</p>
        <p className="photo-picker__hint">JPG, PNG or WEBP · {MAX_FILE_MB} MB max.</p>
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={chooseFile}
          aria-label="Choose a profile picture"
        />
        <div className="photo-picker__actions">
          <button type="button" className="user-btn user-btn--ghost" onClick={() => inputRef.current?.click()}>
            <IoIosCamera size={18} aria-hidden="true" /> Choose photo
          </button>
          {file && (
            <button type="button" className="user-btn" onClick={uploadPhoto} disabled={busy}>
              {busy ? 'Uploading…' : 'Upload photo'}
            </button>
          )}
        </div>
        {file && (
          <p className="photo-picker__file">
            {file.name}
            <button type="button" onClick={() => setFile(null)} aria-label="Remove selected photo">
              <span aria-hidden="true">&times;</span>
            </button>
          </p>
        )}
        {error && <p role="alert" className="photo-picker__error">{error}</p>}
      </div>
    </div>
  )
}
