import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useOutletContext, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { notify } from '../utils/notify.js'
import {
  IoIosAlert,
  IoIosCalendar,
  IoIosCheckmarkCircle,
  IoIosCloudUpload,
  IoIosCreate,
  IoIosDocument,
  IoIosDownload,
  IoIosPerson,
  IoIosSearch,
  IoIosTime,
  IoIosTrash,
} from 'react-icons/io'
import { badgeForStatus } from '../admin/applications-components/ApplicationTimeline.jsx'
import { ProfilePhotoPicker } from './ProfilePhotoPicker.jsx'
import './User.css'

const STAGES = [
  'New',
  'In review',
  'Interview',
  'Background checking',
  'Requirements',
  'Offer',
  'Hired',
]
const MAX_FILE_MB = 5 // matches the server's default MAX_UPLOAD_SIZE_MB

const EMPTY_REFERRAL = {
  personName: '',
  personEmail: '',
  personPhone: '',
  position: '',
  note: '',
  consent: false,
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^\+?\d[\d\s()-]{6,23}$/

const validateReferral = (values) => {
  const errors = {}
  if (!values.personName.trim()) errors.personName = 'Enter their full name.'
  if (!values.personEmail.trim()) {
    errors.personEmail = 'Enter their email address.'
  } else if (!EMAIL_PATTERN.test(values.personEmail.trim())) {
    errors.personEmail = 'Enter a valid email address, like name@example.com.'
  }
  if (values.personPhone.trim() && !PHONE_PATTERN.test(values.personPhone.trim())) {
    errors.personPhone = 'Enter a valid mobile number, like 0917 123 4567.'
  }
  if (!values.consent) {
    errors.consent = 'Confirm you have their permission to share these details.'
  }
  return errors
}

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(value))
    : '—'

const hasSavedCredentials = (user) => {
  const saved = user?.credentials
  if (!saved) return false
  return Boolean(
    saved.birthday || saved.address || saved.sss || saved.pagibig || saved.philhealth ||
    saved.notes || saved.expectedSalary || saved.experiences?.length ||
    saved.skills?.length || saved.capabilities?.length
  )
}

const relativeTime = (value) => {
  if (!value) return 'Recently'
  const diff = Date.now() - new Date(value).getTime()
  const days = Math.floor(diff / 86_400_000)
  if (days < 1) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 30) return `${days} days ago`
  return formatDate(value)
}

const iconForStatus = (status) => {
  if (status === 'Interview') return IoIosCalendar
  if (status === 'Background checking') return IoIosSearch
  if (status === 'Requirements') return IoIosDocument
  if (status === 'Rejected') return IoIosAlert
  if (status === 'Hired' || status === 'Offer') return IoIosCheckmarkCircle
  return IoIosPerson
}

const toneForStatus = (status) => {
  if (status === 'Interview') return 'is-info'
  if (status === 'Rejected') return 'is-danger'
  return 'is-neutral'
}

const nextStepFor = (application) => {
  const status = application.status
  if (status === 'New') return 'HR will review your application and update its status here.'
  if (status === 'In review') return 'HR will contact you for an interview once the review is complete.'
  if (status === 'Interview') return 'Keep your phone lines open for a call from our HR team.'
  if (status === 'Background checking') {
    return 'HR is checking your background and references. We will update you once this is complete.'
  }
  if (status === 'Requirements') {
    return 'Prepare your pre-employment requirements. HR will email the list and the deadline.'
  }
  if (status === 'Offer') return 'HR will email the offer details and next steps.'
  if (status === 'Hired') return 'Welcome to the team! HR will email your onboarding details.'
  if (status === 'Rejected') {
    return application.reapplication?.granted && !application.reapplication.usedAt
      ? 'HR gave you another chance to apply for this role. Use the invitation on the Browse roles page.'
      : 'You may apply for other open roles. To apply again for this role, HR must give you another chance.'
  }
  return 'We will email you when your application moves to the next stage.'
}

export const UserIndex = () => {
  const { user, setUser } = useOutletContext()
  const { id } = useParams()
  const location = useLocation()
  const [applications, setApplications] = useState([])
  const [job, setJob] = useState(null)
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [editValues, setEditValues] = useState(null)
  const [saveState, setSaveState] = useState({ message: '', error: '', busy: false })
  const [documentMessage, setDocumentMessage] = useState('')
  const [uploadFiles, setUploadFiles] = useState([])
  const [uploadBusy, setUploadBusy] = useState(false)
  const [referral, setReferral] = useState(EMPTY_REFERRAL)
  const [referralErrors, setReferralErrors] = useState({})
  const [referralState, setReferralState] = useState({ busy: false, error: '', sent: false })
  const [referralSentName, setReferralSentName] = useState('')
  const dialogRef = useRef(null)
  const editTriggerRef = useRef(null)
  const fileInputRef = useRef(null)
  const referralErrorRef = useRef(null)

  useEffect(() => {
    if (user || !id) return undefined
    let active = true
    const loadUser = async () => {
      try {
        const data = await api.getUser(id)
        if (active) setUser(data)
      } catch (requestError) {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
      }
    }
    loadUser()
    return () => {
      active = false
    }
  }, [id, user, setUser])

  useEffect(() => {
    let active = true
    setLoadState('loading')
    const loadApplications = async () => {
      try {
        const data = await api.myApplications()
        if (!active) return
        setApplications(data)
        setLoadState('ready')
      } catch (requestError) {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
      }
    }
    loadApplications()
    return () => {
      active = false
    }
  }, [reloadKey])

  useEffect(() => {
    if (location.hash === '#notifications') {
      document.getElementById('notifications')?.scrollIntoView()
    }
  }, [location.hash])

  useEffect(() => {
    const jobId = applications[0]?.job
    if (!jobId) {
      setJob(null)
      return undefined
    }
    let active = true
    const loadJob = async () => {
      try {
        const data = await api.getJob(jobId)
        if (active) setJob(data)
      } catch {
        if (active) setJob(null)
      }
    }
    loadJob()
    return () => {
      active = false
    }
  }, [applications])

  const application = applications[0] ?? null
  const documents = application
    ? [
        ...(application.resume
          ? [{
              id: 'resume',
              name: application.resumeName || application.resume,
              type: 'Résumé',
              download: () => api.downloadResume(application._id),
            }]
          : []),
        ...(application.additionalFiles || []).map((filename, index) => ({
          id: `attachment-${index}`,
          name: application.additionalFileNames?.[index] || filename,
          type: `Attachment ${index + 1}`,
          download: () => api.downloadAttachment(application._id, index),
        })),
      ]
    : []
  const fullName = `${user?.firstName || ''} ${user?.lastName || ''}`.trim()
  const credentialsTo = `/user/${id || user?.id}/credentials`
  const examTo = `/user/${id || user?.id}/exams`
  const missingCredentials = Boolean(user) && !hasSavedCredentials(user)
  const credentialApproved = application?.review?.credentials?.status === 'approved'
  const examSteps = application?.review?.exam?.steps || []
  const roleAccessStatus = application?.review?.exam?.roleExamAccess?.status || 'locked'
  const hasActionableExamStep = examSteps.some((step) => {
    if (!['ready', 'in_progress'].includes(step.status)) return false
    if (step.key === 'role' && roleAccessStatus !== 'approved') return false
    return true
  })
  const generalDone = examSteps.some((step) => step.key === 'general' && ['passed', 'failed', 'submitted'].includes(step.status))
  const iqDone = examSteps.some((step) => step.key === 'iq' && ['passed', 'failed', 'submitted'].includes(step.status))
  const roleLocked = examSteps.some((step) => step.key === 'role' && step.status === 'locked')
  const awaitingRoleApproval = generalDone && iqDone && roleLocked && roleAccessStatus !== 'approved'
  const examReady = credentialApproved && hasActionableExamStep
  const examWaiting = credentialApproved && !hasActionableExamStep && (
    awaitingRoleApproval || ['submitted', 'passed', 'failed'].includes(application?.review?.exam?.status)
  )


  const timeline = useMemo(() => {
    if (!application) return []
    const entries = [...(application.timeline || [])].sort(
      (a, b) => new Date(a.at || 0) - new Date(b.at || 0)
    )
    const stages = entries.map((entry, index) => ({
      key: entry._id || `${entry.status}-${entry.at || index}-${index}`,
      label: entry.status,
      detail: formatDate(entry.at),
      state: index === entries.length - 1 && !['Hired', 'Rejected'].includes(entry.status) ? 'current' : 'done',
      icon: iconForStatus(entry.status),
    }))

    const currentIndex = STAGES.indexOf(application.status)
    if (currentIndex >= 0 && currentIndex < STAGES.length - 1 && !stages.some((s) => s.label === STAGES[currentIndex + 1])) {
      stages.push({
        key: `upcoming-${STAGES[currentIndex + 1]}`,
        label: STAGES[currentIndex + 1],
        detail: 'Not yet reached',
        state: 'upcoming',
        icon: iconForStatus(STAGES[currentIndex + 1]),
      })
    }
    return stages.slice(-3)
  }, [application])

  const notifications = useMemo(
    () => {
      const updates = applications.flatMap((item) => [
        ...(item.timeline || []).map((entry, index) => ({
          id: `${item._id}:${entry._id || `${entry.status}-${index}`}`,
          at: entry.at,
          label:
            entry.status === 'New'
              ? 'Application received'
              : entry.status === 'Rejected'
                ? 'Application rejected'
                : 'Application update',
          text:
            entry.status === 'Rejected'
              ? `Your application for ${item.position} was rejected. You may apply for other open roles; HR can grant another chance for this role.`
              : `Your application for ${item.position} is now ${entry.status}.`,
          icon: iconForStatus(entry.status),
          tone: toneForStatus(entry.status),
        })),
        ...(item.reapplication?.granted
          ? [{
              id: `${item._id}:reapplication`,
              at: item.reapplication.at,
              label: 'Another chance granted',
              text: `HR invited you to apply again for ${item.position}.`,
              icon: IoIosCheckmarkCircle,
              tone: 'is-info',
            }]
          : []),
      ])
      return updates
        .sort((a, b) => new Date(b.at || 0) - new Date(a.at || 0))
        .slice(0, 3)
        .map((item, index) => ({
          ...item,
          time: relativeTime(item.at),
          unread: index === 0,
        }))
    },
    [applications]
  )

  const openEdit = (event) => {
    editTriggerRef.current = event.currentTarget
    setEditValues({
      phone: user?.phone || '',
      position: application?.position || '',
    })
    setSaveState({ message: '', error: '', busy: false })
    dialogRef.current?.showModal()
  }

  const closeEdit = () => dialogRef.current?.close()

  const handleEditChange = (event) => {
    const { name, value } = event.target
    setEditValues((current) => ({ ...current, [name]: value }))
  }

  const handleEditSubmit = async (event) => {
    event.preventDefault()
    if (!editValues || !id) return
    setSaveState({ message: '', error: '', busy: true })
    try {
      const phone = editValues.phone.trim()
      const appliedPosition = editValues.position.trim()
      const updated = await api.updateUser(id, { phone })
      setUser(updated)

      if (application && appliedPosition && appliedPosition !== application.position) {
        await api.updateAppliedPosition(application._id, appliedPosition)
        setReloadKey((key) => key + 1)
      }

      setEditValues(null)
      setSaveState({ message: '', error: '', busy: false })
      closeEdit()
      notify('success', 'Details saved', 'Your phone number and applied position were updated.')
    } catch (requestError) {
      setSaveState({ message: '', error: requestError.message, busy: false })
      notify('error', 'Could not save details', requestError.message)
    }
  }

  const chooseDocuments = (event) => {
    const chosen = Array.from(event.target.files || [])
    event.target.value = ''
    if (!chosen.length) return
    const documentTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ]
    if (chosen.some((file) => !documentTypes.includes(file.type))) {
      setDocumentMessage('Upload PDF, DOC or DOCX files only.')
      return
    }
    if (chosen.some((file) => file.size > MAX_FILE_MB * 1024 * 1024)) {
      setDocumentMessage(`Each file must be ${MAX_FILE_MB} MB or smaller.`)
      return
    }
    setDocumentMessage('')
    setUploadFiles((current) => {
      const existing = new Set(current.map((file) => `${file.name}-${file.size}`))
      const fresh = chosen.filter((file) => !existing.has(`${file.name}-${file.size}`))
      return [...current, ...fresh].slice(0, 3)
    })
  }

  const uploadDocuments = async () => {
    if (!application || !uploadFiles.length) return
    setUploadBusy(true)
    setDocumentMessage('')
    try {
      await api.uploadDocuments(application._id, uploadFiles)
      setUploadFiles([])
      setReloadKey((key) => key + 1)
      notify('success', 'Documents uploaded', 'Your files were added to your application.')
    } catch (requestError) {
      setDocumentMessage(requestError.message)
      notify('error', 'Could not upload documents', requestError.message)
    } finally {
      setUploadBusy(false)
    }
  }

  const downloadDocument = async (doc) => {
    setDocumentMessage('')
    try {
      await doc.download()
    } catch (error) {
      setDocumentMessage(error.message)
      notify('error', 'Download failed', error.message)
    }
  }

  const handleReferralChange = (event) => {
    const { name, type, value, checked } = event.target
    const nextValue = type === 'checkbox' ? checked : value
    setReferral((current) => ({ ...current, [name]: nextValue }))
    setReferralErrors((current) => ({ ...current, [name]: '' }))
    setReferralState((current) => ({ ...current, error: '' }))
  }

  const resetReferral = () => {
    setReferral(EMPTY_REFERRAL)
    setReferralErrors({})
    setReferralState({ busy: false, error: '', sent: false })
    setReferralSentName('')
  }

  const handleReferralSubmit = async (event) => {
    event.preventDefault()
    const errors = validateReferral(referral)
    setReferralErrors(errors)
    if (Object.keys(errors).length) {
      // Let the summary render before moving focus to it.
      requestAnimationFrame(() => referralErrorRef.current?.focus())
      return
    }

    setReferralState({ busy: true, error: '', sent: false })
    try {
      await api.createReferral({
        personName: referral.personName,
        personEmail: referral.personEmail,
        personPhone: referral.personPhone,
        position: referral.position,
        note: referral.note,
        consent: referral.consent,
      })
      setReferralSentName(referral.personName.trim())
      setReferral(EMPTY_REFERRAL)
      setReferralErrors({})
      setReferralState({ busy: false, error: '', sent: true })
      notify('success', 'Referral sent', 'Thanks! We will contact them about open roles.')
    } catch (requestError) {
      setReferralState({ busy: false, error: requestError.message, sent: false })
      notify('error', 'Could not send referral', requestError.message)
    }
  }

  const referralErrorCount = Object.keys(referralErrors).filter((key) => referralErrors[key]).length

  if (loadState === 'error') {
    return (
      <div className="user-page">
        <section className="user-panel" role="alert">
          <h1 className="user-title">We could not load your dashboard</h1>
          <p className="user-subtitle">{loadError} Check your connection and try again.</p>
          <button type="button" className="user-btn" onClick={() => setReloadKey((key) => key + 1)}>
            Retry
          </button>
        </section>
      </div>
    )
  }

  return (
    <div className="user-page">
      <section className="user-profile" id="profile" aria-labelledby="profile-title">
        <div className="user-profile__head">
          <div>
            <p className="user-eyebrow">My account</p>
            <h1 className="user-title" id="profile-title">Hello, {user?.firstName || 'there'}</h1>
            <p className="user-subtitle">Keep your details up to date so HR can reach you.</p>
            {missingCredentials && (
              <p className="user-cred-alert">
                <IoIosAlert size={18} aria-hidden="true" />
                <span>
                  You haven’t filled out your credentials yet.{' '}
                  <Link to={credentialsTo}>Complete them now</Link> so HR has your details.
                </span>
              </p>
            )}
            {credentialApproved && !examReady && !examWaiting && (
              <p className="user-cred-alert">
                <IoIosCheckmarkCircle size={18} aria-hidden="true" />
                <span>
                  HR approved your details. You can take the exam once HR allows it.
                </span>
              </p>
            )}
            {examReady && (
              <p className="user-cred-alert">
                <IoIosCheckmarkCircle size={18} aria-hidden="true" />
                <span>
                  {application?.review?.exam?.secondChance?.granted
                    ? 'HR gave you a second chance at the exam.'
                    : 'HR approved your details and allowed you to take the exam.'}{' '}
                  <Link to={examTo}>Take your exam now</Link>.
                </span>
              </p>
            )}
            {examWaiting && (
              <p className="user-cred-alert">
                <IoIosTime size={18} aria-hidden="true" />
                <span>
                  Your exam is with HR for review. <Link to={examTo}>See your result</Link>.
                </span>
              </p>
            )}
          </div>
          <button type="button" className="user-btn" onClick={openEdit}>
            <IoIosCreate size={18} aria-hidden="true" /> Edit details
          </button>
        </div>

        <div className="user-profile__body">
          <ProfilePhotoPicker user={user} onUpdated={setUser} />

          <dl className="user-details">
            <div>
              <dt>Full name</dt>
              <dd>{fullName || '—'}</dd>
            </div>
            <div>
              <dt>Username</dt>
              <dd>{user?.username || '—'}</dd>
            </div>
            <div>
              <dt>Email address</dt>
              <dd>{user?.email || '—'}</dd>
            </div>
            <div>
              <dt>Mobile number</dt>
              <dd>{user?.phone || '—'}</dd>
            </div>
            <div>
              <dt>Preferred position</dt>
              <dd>{user?.position || '—'}</dd>
            </div>
            <div>
              <dt>Applied position</dt>
              <dd>{application?.position || '—'}</dd>
            </div>
            <div>
              <dt>Member since</dt>
              <dd>{formatDate(user?.createdAt)}</dd>
            </div>
          </dl>
        </div>
      </section>

      {saveState.message && <p role="status" className="creds-notice">{saveState.message}</p>}

      <div className="user-grid">
        <section className="user-panel" id="application" aria-labelledby="application-title">
          <div className="user-panel__head">
            <h2 id="application-title">Current application</h2>
            {application && (
              <span className={`status ${badgeForStatus(application.status)}`}>{application.status}</span>
            )}
          </div>

          {loadState === 'loading' ? (
            <p className="user-subtitle" role="status">Loading your application…</p>
          ) : !application ? (
            <div>
              <p className="user-subtitle">
                You have not applied for a role yet. Browse the open roles and send an application.
              </p>
              <Link className="user-btn" to={`/user/${id}/roles`}>See open roles</Link>
            </div>
          ) : (
            <>
              {applications.length > 1 && (
                <div className="mt-(--space-16) border-t border-(--border) pt-(--space-16)">
                  <h3 className="text-xs font-bold uppercase text-(--muted)">Other applications</h3>
                  <ul className="mt-(--space-8) space-y-(--space-8)">
                    {applications.slice(1).map((item) => (
                      <li
                        key={item._id}
                        className="flex flex-wrap items-center justify-between gap-(--space-8) text-sm"
                      >
                        <span className="text-(--ink)">{item.position}</span>
                        <span className="flex items-center gap-(--space-8)">
                          <span className={`status ${badgeForStatus(item.status)}`}>{item.status}</span>
                          <span className="text-xs text-(--muted)">{formatDate(item.createdAt)}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <dl className="user-app__meta">
                <div>
                  <dt>Position</dt>
                  <dd>{application.position}</dd>
                </div>
                <div>
                  <dt>Branch</dt>
                  <dd>{job?.location || 'Cagayan de Oro City'}</dd>
                </div>
                <div>
                  <dt>Submitted</dt>
                  <dd>{formatDate(application.createdAt)}</dd>
                </div>
              </dl>

              {timeline.length > 0 && (
                <ol className="user-timeline">
                  {timeline.map((step) => (
                    <li key={step.key} className={`user-timeline__item is-${step.state}`}>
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
              )}

              <p className="user-note">
                <strong>What happens next:</strong> {nextStepFor(application)}
              </p>
              {application.status === 'Rejected' && (
                <Link className="user-btn user-btn--ghost mt-(--space-14)" to={`/user/${id}/roles`}>
                  Browse other roles
                </Link>
              )}
            </>
          )}
        </section>

        <section className="user-panel" id="notifications" aria-labelledby="notifications-title">
          <div className="user-panel__head">
            <h2 id="notifications-title">Updates</h2>
            <span className="user-count">{notifications.length} updates</span>
          </div>

          {notifications.length === 0 ? (
            <p className="user-subtitle">Updates about your application will appear here.</p>
          ) : (
            <ul className="user-notifications">
              {notifications.map((item) => (
                <li key={item.id}>
                  <div className={`user-notif ${item.unread ? 'is-unread' : ''}`}>
                    <span className={`user-notif__icon ${item.tone}`}>
                      <item.icon size={20} aria-hidden="true" />
                    </span>
                    <span className="user-notif__body">
                      <span className="user-notif__label">
                        {item.label}
                        {item.unread && <span className="user-notif__dot" aria-label="Latest" />}
                      </span>
                      <span className="user-notif__text">{item.text}</span>
                      <span className="user-notif__time">{item.time}</span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="user-panel user-documents" id="documents" aria-labelledby="documents-title">
        <div className="user-panel__head">
          <div>
            <h2 id="documents-title">Submitted documents</h2>
            <p className="user-subtitle">
              Files sent with your application and any you add later. HR sees all of them.
            </p>
          </div>
          <span className="user-count">{documents.length} files</span>
        </div>

        <div className="user-doc-upload">
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            multiple
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={chooseDocuments}
            aria-label="Choose documents to upload"
          />
          <button
            type="button"
            className="user-btn user-btn--ghost"
            onClick={() => fileInputRef.current?.click()}
            disabled={!application}
          >
            <IoIosCloudUpload size={18} aria-hidden="true" /> Choose files
          </button>
          <p className="user-hint">PDF, DOC or DOCX · {MAX_FILE_MB} MB each · up to 3 at a time.</p>
        </div>

        {!application && <p className="user-hint">Submit an application first to add documents.</p>}

        {uploadFiles.length > 0 && (
          <ul className="user-upload-list">
            {uploadFiles.map((file, index) => (
              <li key={`${file.name}-${file.size}-${index}`}>
                <IoIosDocument size={18} aria-hidden="true" />
                <span>{file.name}</span>
                <button
                  type="button"
                  onClick={() => setUploadFiles((current) => current.filter((_, i) => i !== index))}
                  aria-label={`Remove ${file.name}`}
                >
                  <IoIosTrash size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {uploadFiles.length > 0 && (
          <button type="button" className="user-btn" onClick={uploadDocuments} disabled={uploadBusy}>
            {uploadBusy ? 'Uploading…' : 'Upload documents'}
          </button>
        )}

        {documentMessage && <p role="alert" className="user-form-note">{documentMessage}</p>}

        {documents.length === 0 ? (
          <p className="user-subtitle">No files were sent with this application.</p>
        ) : (
          <ul className="user-docs">
            {documents.map((doc) => (
              <li key={doc.id} className="user-doc">
                <span className="user-doc__icon">
                  <IoIosDocument size={22} aria-hidden="true" />
                </span>
                <div className="user-doc__info">
                  <p className="user-doc__name">{doc.name}</p>
                  <p className="user-doc__meta">
                    {doc.type} · Submitted {formatDate(application.createdAt)}
                  </p>
                </div>
                <span className="status status--success">Received</span>
                <div className="user-doc__actions">
                  <button
                    type="button"
                    className="user-doc__action"
                    aria-label={`Download ${doc.name}`}
                    title="Download"
                    onClick={() => downloadDocument(doc)}
                  >
                    <IoIosDownload size={18} aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="user-panel user-referral" id="referral" aria-labelledby="referral-title">
        <div className="user-panel__head">
          <div>
            <h2 id="referral-title">Refer someone</h2>
            <p className="user-subtitle">
              Know someone who would be a good fit? Share their details and we’ll invite them to apply.
            </p>
          </div>
        </div>

        {referralState.sent ? (
          <div className="user-referral__sent" role="status">
            <p className="user-note">
              <strong>Referral sent.</strong> Thank you for recommending {referralSentName}. Our HR team will
              contact them about open roles.
            </p>
            <div className="user-referral__actions">
              <button type="button" className="user-btn user-btn--ghost" onClick={resetReferral}>
                Refer someone else
              </button>
              <Link className="user-btn user-btn--ghost" to={`/user/${id}/roles`}>Browse open roles</Link>
            </div>
          </div>
        ) : (
          <form className="user-referral__form" onSubmit={handleReferralSubmit} noValidate>
            {referralErrorCount > 0 && (
              <p
                ref={referralErrorRef}
                className="user-referral__banner"
                role="alert"
                tabIndex={-1}
              >
                Check the {referralErrorCount} {referralErrorCount === 1 ? 'field' : 'fields'} below and try again.
              </p>
            )}
            {referralState.error && (
              <p className="user-referral__banner" role="alert">{referralState.error}</p>
            )}

            <div className={`user-field${referralErrors.personName ? ' is-error' : ''}`}>
              <label htmlFor="referral-name">Their full name (required)</label>
              <input
                id="referral-name"
                name="personName"
                type="text"
                autoComplete="name"
                value={referral.personName}
                onChange={handleReferralChange}
                aria-invalid={Boolean(referralErrors.personName)}
                aria-describedby={referralErrors.personName ? 'referral-name-error' : undefined}
              />
              {referralErrors.personName && (
                <p className="user-field__error" id="referral-name-error">{referralErrors.personName}</p>
              )}
            </div>

            <div className={`user-field${referralErrors.personEmail ? ' is-error' : ''}`}>
              <label htmlFor="referral-email">Email address (required)</label>
              <input
                id="referral-email"
                name="personEmail"
                type="email"
                autoComplete="email"
                value={referral.personEmail}
                onChange={handleReferralChange}
                aria-invalid={Boolean(referralErrors.personEmail)}
                aria-describedby={referralErrors.personEmail ? 'referral-email-error' : undefined}
              />
              {referralErrors.personEmail && (
                <p className="user-field__error" id="referral-email-error">{referralErrors.personEmail}</p>
              )}
            </div>

            <div className={`user-field${referralErrors.personPhone ? ' is-error' : ''}`}>
              <label htmlFor="referral-phone">Mobile number (optional)</label>
              <input
                id="referral-phone"
                name="personPhone"
                type="tel"
                autoComplete="tel"
                value={referral.personPhone}
                onChange={handleReferralChange}
                aria-invalid={Boolean(referralErrors.personPhone)}
                aria-describedby={referralErrors.personPhone ? 'referral-phone-error' : undefined}
              />
              {referralErrors.personPhone ? (
                <p className="user-field__error" id="referral-phone-error">{referralErrors.personPhone}</p>
              ) : (
                <p className="user-field__hint">For example, 0917 123 4567.</p>
              )}
            </div>

            <div className="user-field">
              <label htmlFor="referral-position">Role they’re interested in (optional)</label>
              <input
                id="referral-position"
                name="position"
                type="text"
                placeholder="e.g. Service mechanic"
                value={referral.position}
                onChange={handleReferralChange}
              />
            </div>

            <div className="user-field user-field--full">
              <label htmlFor="referral-note">Why would they be a good fit? (optional)</label>
              <textarea
                id="referral-note"
                name="note"
                value={referral.note}
                onChange={handleReferralChange}
                maxLength={1000}
                placeholder="Tell us about their experience or skills."
              />
            </div>

            <div className={`user-field user-referral__consent${referralErrors.consent ? ' is-error' : ''}`}>
              <input
                id="referral-consent"
                name="consent"
                type="checkbox"
                checked={referral.consent}
                onChange={handleReferralChange}
                aria-invalid={Boolean(referralErrors.consent)}
                aria-describedby={referralErrors.consent ? 'referral-consent-error' : undefined}
              />
              <div>
                <label htmlFor="referral-consent">
                  I have their permission to share these details (required)
                </label>
                <p className="user-field__hint">
                  We’ll use these details only to contact them about jobs at CDO 2 Cycles.
                </p>
                {referralErrors.consent && (
                  <p className="user-field__error" id="referral-consent-error">{referralErrors.consent}</p>
                )}
              </div>
            </div>

            <div className="user-referral__actions">
              <button type="submit" className="user-btn" disabled={referralState.busy}>
                {referralState.busy ? 'Sending…' : 'Send referral'}
              </button>
              <p className="user-form-note">
                Their details stay private and are used only for recruitment.
              </p>
            </div>
          </form>
        )}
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
        <p className="user-subtitle">
          Only your mobile number and applied position can be changed here. Your name, username and
          email cannot be edited.
        </p>

        {saveState.error && (
          <p role="alert" className="application-form__banner">{saveState.error}</p>
        )}

        {editValues && (
          <form className="user-modal__form" onSubmit={handleEditSubmit}>
            <div className="user-field">
              <label htmlFor="edit-phone">Mobile number (optional)</label>
              <input id="edit-phone" name="phone" type="tel" autoComplete="tel" value={editValues.phone} onChange={handleEditChange} />
            </div>
            <div className="user-field">
              <label htmlFor="edit-position">Applied position (optional)</label>
              <input id="edit-position" name="position" type="text" value={editValues.position} onChange={handleEditChange} />
            </div>
            <div className="user-modal__actions">
              <button type="button" className="user-btn user-btn--ghost" onClick={closeEdit}>Cancel</button>
              <button type="submit" className="user-btn" disabled={saveState.busy}>
                {saveState.busy ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  )
}
