import { useEffect, useRef, useState } from 'react'
import {
  IoIosAlert,
  IoIosAttach,
  IoIosCalendar,
  IoIosCamera,
  IoIosCheckmarkCircle,
  IoIosCreate,
  IoIosDocument,
  IoIosDownload,
  IoIosEye,
  IoIosPerson,
} from 'react-icons/io'
import './User.css'

/* Sample data only — no API calls yet (design pass). */
const sampleUser = {
  firstName: 'Juan',
  lastName: 'Dela Cruz',
  username: 'juan.delacruz',
  email: 'juan.delacruz@example.com',
  phone: '0917 123 4567',
  position: 'Service Mechanic',
  joined: 'Nov 3, 2026',
}

const application = {
  role: 'Service Mechanic',
  location: 'Gusa Highway branch',
  submitted: 'Nov 3, 2026',
  status: 'In review',
  badge: 'status--warning',
  nextStep: 'HR will contact you for an interview once the initial review is complete.',
  timeline: [
    { label: 'Applied', detail: 'Nov 3, 2026', state: 'done', icon: IoIosCheckmarkCircle },
    { label: 'In review', detail: 'Nov 5, 2026', state: 'current', icon: IoIosAlert },
    { label: 'Interview', detail: 'Date to be confirmed', state: 'upcoming', icon: IoIosCalendar },
  ],
}

const notifications = [
  {
    id: 1,
    label: 'Application update',
    text: 'Your application for Service Mechanic is now In review.',
    time: '2 hours ago',
    unread: true,
    icon: IoIosCheckmarkCircle,
    tone: 'is-warning',
  },
  {
    id: 2,
    label: 'Interview',
    text: 'Please keep your phone lines open for a call from our HR team.',
    time: 'Yesterday',
    unread: true,
    icon: IoIosCalendar,
    tone: 'is-info',
  },
  {
    id: 3,
    label: 'Welcome',
    text: 'Your careers account is ready. You can now track your application here.',
    time: 'Nov 3, 2026',
    unread: false,
    icon: IoIosPerson,
    tone: 'is-neutral',
  },
]

const documents = [
  {
    id: 1,
    name: 'Juan Dela Cruz - Resume.pdf',
    type: 'Résumé',
    size: '248 KB',
    submitted: 'Nov 3, 2026',
    status: 'Received',
    badge: 'status--success',
    icon: IoIosDocument,
  },
  {
    id: 2,
    name: 'Valid ID - Juan Dela Cruz.pdf',
    type: 'Valid ID',
    size: '1.2 MB',
    submitted: 'Nov 3, 2026',
    status: 'Received',
    badge: 'status--success',
    icon: IoIosDocument,
  },
  {
    id: 3,
    name: 'TESDA Certificate.pdf',
    type: 'Certificate',
    size: '640 KB',
    submitted: 'Nov 3, 2026',
    status: 'In review',
    badge: 'status--warning',
    icon: IoIosDocument,
  },
  {
    id: 4,
    name: 'Character Reference.docx',
    type: 'Additional file',
    size: '92 KB',
    submitted: 'Nov 5, 2026',
    status: 'Received',
    badge: 'status--success',
    icon: IoIosAttach,
  },
]

const emptyReferral = { name: '', email: '', phone: '', role: '', note: '' }

export const UserIndex = () => {
  const [user, setUser] = useState(sampleUser)
  const [editValues, setEditValues] = useState(sampleUser)
  const [photo, setPhoto] = useState(null)
  const [referral, setReferral] = useState(emptyReferral)
  const [referralMessage, setReferralMessage] = useState('')
  const dialogRef = useRef(null)
  const editTriggerRef = useRef(null)
  const photoInputRef = useRef(null)

  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase()

  useEffect(() => {
    if (!photo) return undefined
    return () => URL.revokeObjectURL(photo)
  }, [photo])

  const openEdit = () => {
    setEditValues(user)
    dialogRef.current?.showModal()
  }

  const closeEdit = () => dialogRef.current?.close()

  const handleEditChange = (event) => {
    const { name, value } = event.target
    setEditValues((current) => ({ ...current, [name]: value }))
  }

  const handleEditSubmit = (event) => {
    event.preventDefault()
    setUser(editValues) // Preview only — nothing is saved to a server.
    closeEdit()
  }

  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setPhoto(URL.createObjectURL(file)) // Local preview only — no upload.
  }

  const handleReferralChange = (event) => {
    const { name, value } = event.target
    setReferral((current) => ({ ...current, [name]: value }))
  }

  const handleReferralSubmit = (event) => {
    event.preventDefault()
    setReferral(emptyReferral)
    setReferralMessage('Sample form only — no referral was sent.')
  }

  return (
    <div className="user-page">
      <section className="user-profile" id="profile" aria-labelledby="profile-title">
        <div className="user-profile__head">
          <div>
            <p className="user-eyebrow">My account</p>
            <h1 className="user-title" id="profile-title">Hello, {user.firstName}</h1>
            <p className="user-subtitle">Keep your details up to date so HR can reach you.</p>
          </div>
          <button ref={editTriggerRef} type="button" className="user-btn" onClick={openEdit}>
            <IoIosCreate size={18} aria-hidden="true" /> Edit details
          </button>
        </div>

        <div className="user-profile__body">
          <div className="user-avatar-block">
            <div className="user-avatar">
              {photo ? (
                <img src={photo} alt={`Profile photo of ${user.firstName} ${user.lastName}`} />
              ) : (
                <span aria-hidden="true">{initials}</span>
              )}
            </div>
            <button
              type="button"
              className="user-btn user-btn--ghost"
              onClick={() => photoInputRef.current?.click()}
            >
              <IoIosCamera size={18} aria-hidden="true" /> Update photo
            </button>
            <input
              ref={photoInputRef}
              className="visually-hidden"
              type="file"
              accept="image/*"
              tabIndex={-1}
              aria-label="Choose a profile photo"
              onChange={handlePhotoChange}
            />
            <p className="user-hint">Sample only — not uploaded.</p>
          </div>

          <dl className="user-details">
            <div>
              <dt>Full name</dt>
              <dd>{user.firstName} {user.lastName}</dd>
            </div>
            <div>
              <dt>Username</dt>
              <dd>{user.username}</dd>
            </div>
            <div>
              <dt>Email address</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Mobile number</dt>
              <dd>{user.phone}</dd>
            </div>
            <div>
              <dt>Position applied for</dt>
              <dd>{user.position}</dd>
            </div>
            <div>
              <dt>Member since</dt>
              <dd>{user.joined}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="user-grid">
        <section className="user-panel" id="application" aria-labelledby="application-title">
          <div className="user-panel__head">
            <h2 id="application-title">Current application</h2>
            <span className={`status ${application.badge}`}>{application.status}</span>
          </div>

          <dl className="user-app__meta">
            <div>
              <dt>Position</dt>
              <dd>{application.role}</dd>
            </div>
            <div>
              <dt>Branch</dt>
              <dd>{application.location}</dd>
            </div>
            <div>
              <dt>Submitted</dt>
              <dd>{application.submitted}</dd>
            </div>
          </dl>

          <ol className="user-timeline">
            {application.timeline.map((step) => (
              <li key={step.label} className={`user-timeline__item is-${step.state}`}>
                <span className="user-timeline__marker">
                  <step.icon size={18} aria-hidden="true" />
                </span>
                <span>
                  <strong>{step.label}</strong>
                  <span className="user-timeline__detail">{step.detail}</span>
                </span>
              </li>
            ))}
          </ol>

          <p className="user-note">
            <strong>What happens next:</strong> {application.nextStep}
          </p>
        </section>

        <section className="user-panel" id="notifications" aria-labelledby="notifications-title">
          <div className="user-panel__head">
            <h2 id="notifications-title">Notifications</h2>
            <span className="user-count">2 unread</span>
          </div>

          <ul className="user-notifications">
            {notifications.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className={`user-notif ${item.unread ? 'is-unread' : ''}`}
                  aria-label={`${item.label}: ${item.text}`}
                >
                  <span className={`user-notif__icon ${item.tone}`}>
                    <item.icon size={20} aria-hidden="true" />
                  </span>
                  <span className="user-notif__body">
                    <span className="user-notif__label">
                      {item.label}
                      {item.unread && <span className="user-notif__dot" aria-label="Unread" />}
                    </span>
                    <span className="user-notif__text">{item.text}</span>
                    <span className="user-notif__time">{item.time}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="user-panel user-documents" id="documents" aria-labelledby="documents-title">
        <div className="user-panel__head">
          <div>
            <h2 id="documents-title">Submitted documents</h2>
            <p className="user-subtitle">
              Files you sent with your application. Sample only — no files are stored.
            </p>
          </div>
          <span className="user-count">{documents.length} files</span>
        </div>

        <ul className="user-docs">
          {documents.map((doc) => (
            <li key={doc.id} className="user-doc">
              <span className="user-doc__icon">
                <doc.icon size={22} aria-hidden="true" />
              </span>
              <div className="user-doc__info">
                <p className="user-doc__name">{doc.name}</p>
                <p className="user-doc__meta">
                  {doc.type} · {doc.size} · Submitted {doc.submitted}
                </p>
              </div>
              <span className={`status ${doc.badge}`}>{doc.status}</span>
              <div className="user-doc__actions">
                <button type="button" className="user-doc__action" aria-label={`View ${doc.name}`} title="View">
                  <IoIosEye size={18} aria-hidden="true" />
                </button>
                <button type="button" className="user-doc__action" aria-label={`Download ${doc.name}`} title="Download">
                  <IoIosDownload size={18} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="user-panel user-referral" aria-labelledby="referral-title">
        <div className="user-panel__head">
          <div>
            <h2 id="referral-title">Refer a friend</h2>
            <p className="user-subtitle">
              Know someone who would be a good fit? Share their details with our HR team.
            </p>
          </div>
        </div>

        <form className="user-referral__form" onSubmit={handleReferralSubmit}>
          <div className="user-field">
            <label htmlFor="referral-name">Full name (required)</label>
            <input
              id="referral-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Juan Dela Cruz"
              value={referral.name}
              onChange={handleReferralChange}
              required
            />
          </div>
          <div className="user-field">
            <label htmlFor="referral-email">Email address (required)</label>
            <input
              id="referral-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={referral.email}
              onChange={handleReferralChange}
              required
            />
          </div>
          <div className="user-field">
            <label htmlFor="referral-phone">Mobile number</label>
            <input
              id="referral-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="0917 123 4567"
              value={referral.phone}
              onChange={handleReferralChange}
            />
          </div>
          <div className="user-field">
            <label htmlFor="referral-role">Position of interest</label>
            <select
              id="referral-role"
              name="role"
              value={referral.role}
              onChange={handleReferralChange}
            >
              <option value="">Choose a position</option>
              <option value="Service Mechanic">Service Mechanic</option>
              <option value="Parts Clerk">Parts Clerk</option>
              <option value="Sales Consultant">Sales Consultant</option>
              <option value="Cashier">Cashier</option>
            </select>
          </div>
          <div className="user-field user-field--full">
            <label htmlFor="referral-note">Short note (optional)</label>
            <textarea
              id="referral-note"
              name="note"
              rows={3}
              placeholder="Tell us why they would be a good fit."
              value={referral.note}
              onChange={handleReferralChange}
            />
          </div>
          <div className="user-referral__actions">
            <button type="submit" className="user-btn">Send referral</button>
            <p className="user-form-note" role="status">{referralMessage}</p>
          </div>
        </form>
      </section>

      <dialog
        ref={dialogRef}
        className="user-modal"
        aria-labelledby="edit-title"
        onClose={() => editTriggerRef.current?.focus()}
      >
        <div className="user-modal__head">
          <h2 id="edit-title">Edit details</h2>
          <button type="button" className="user-modal__close" onClick={closeEdit} aria-label="Close edit details">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <p className="user-subtitle">Update your contact information. Changes here are a preview only.</p>

        <form className="user-modal__form" onSubmit={handleEditSubmit}>
          <div className="user-field">
            <label htmlFor="edit-firstName">First name (required)</label>
            <input id="edit-firstName" name="firstName" type="text" autoComplete="given-name" value={editValues.firstName} onChange={handleEditChange} required />
          </div>
          <div className="user-field">
            <label htmlFor="edit-lastName">Last name (required)</label>
            <input id="edit-lastName" name="lastName" type="text" autoComplete="family-name" value={editValues.lastName} onChange={handleEditChange} required />
          </div>
          <div className="user-field">
            <label htmlFor="edit-username">Username (required)</label>
            <input id="edit-username" name="username" type="text" autoComplete="username" value={editValues.username} onChange={handleEditChange} required />
          </div>
          <div className="user-field">
            <label htmlFor="edit-email">Email address (required)</label>
            <input id="edit-email" name="email" type="email" autoComplete="email" value={editValues.email} onChange={handleEditChange} required />
          </div>
          <div className="user-field">
            <label htmlFor="edit-phone">Mobile number</label>
            <input id="edit-phone" name="phone" type="tel" autoComplete="tel" value={editValues.phone} onChange={handleEditChange} />
          </div>
          <div className="user-field">
            <label htmlFor="edit-position">Position applied for</label>
            <input id="edit-position" name="position" type="text" value={editValues.position} onChange={handleEditChange} />
          </div>
          <div className="user-modal__actions">
            <button type="button" className="user-btn user-btn--ghost" onClick={closeEdit}>Cancel</button>
            <button type="submit" className="user-btn">Save changes</button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
