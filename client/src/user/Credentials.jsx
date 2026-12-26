import { useEffect, useState } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'
import { api } from '../api.js'
import { notify } from '../utils/notify.js'
import { IoIosAdd, IoIosArrowForward, IoIosCreate, IoIosTrash } from 'react-icons/io'
import { ProfilePhotoPicker } from './ProfilePhotoPicker.jsx'
import './User.css'
import { DatePicker, thisMonthISO, todayISO } from '../components/DatePicker.jsx'
import './Credentials.css'
import AddCapabilities from './AddCapabilities.jsx'



const capabilityOptions = [
  'Valid driver’s license',
  'Available for weekend shifts',
  'Willing to travel',
  'Can lift heavy equipment',
]

const guideSteps = [
  { id: 'personal', label: 'Personal' },
  { id: 'government', label: 'Government' },
  { id: 'capabilities', label: 'Capabilities' },
  { id: 'work', label: 'Work' },
  { id: 'skills', label: 'Skills' },
  { id: 'experience', label: 'Experience' },
]

const emptyCredentials = {
  birthday: '',
  address: '',
  sss: '',
  pagibig: '',
  philhealth: '',
  experiences: [],
  skills: [],
  capabilities: [],
  availability: 'Immediate',
  workSetup: 'On-site',
  expectedSalary: '',
  notes: '',
}

const fromUser = (user) => {
  const saved = user?.credentials || {}
  return {
    ...emptyCredentials,
    birthday: saved.birthday ? String(saved.birthday).slice(0, 10) : '',
    address: saved.address || '',
    sss: saved.sss || '',
    pagibig: saved.pagibig || '',
    philhealth: saved.philhealth || '',
    experiences: (saved.experiences || []).map((item, index) => ({ ...item, id: String(index) })),
    skills: saved.skills || [],
    capabilities: saved.capabilities || [],
    availability: saved.availability || 'Immediate',
    workSetup: saved.workSetup || 'On-site',
    expectedSalary: saved.expectedSalary || '',
    notes: saved.notes || '',
  }
}

const hasSavedCredentials = (user) => {
  const saved = user?.credentials
  if (!saved) return false
  return Boolean(
    saved.birthday || saved.address || saved.sss || saved.pagibig || saved.philhealth ||
    saved.notes || saved.expectedSalary || saved.experiences?.length ||
    saved.skills?.length || saved.capabilities?.length
  )
}

const ageFrom = (birthday) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return null
  const [year, month, day] = birthday.split('-').map(Number)
  const born = new Date(year, month - 1, day)
  const today = new Date()
  if (Number.isNaN(born.getTime()) || born > today) return null

  let age = today.getFullYear() - year
  if (today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day)) {
    age -= 1
  }
  return age >= 0 && age < 120 ? age : null
}

const formatFullDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return ''
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-PH', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(year, month - 1, day))
}

const formatMonth = (value) => {
  if (!/^\d{4}-\d{2}$/.test(value || '')) return ''
  const [year, month] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('en-PH', { month: 'short', year: 'numeric' }).format(
    new Date(year, month - 1, 1)
  )
}

const parseMonth = (value) => (value ? value.slice(0, 7) : '')

const Detail = ({ label, value, wide = false }) => (
  <div className={`creds-detail${wide ? ' creds-detail--wide' : ''}`}>
    <dt>{label}</dt>
    <dd>{value || '—'}</dd>
  </div>
)

export const Credentials = () => {
  
  const { user, setUser } = useOutletContext()
  const { id: routeId } = useParams()
  const [credentials, setCredentials] = useState(() => fromUser(user))
  const [phone, setPhone] = useState(() => user?.phone || '')
  const [skillInput, setSkillInput] = useState('')
  const [notice, setNotice] = useState({ text: '', error: false })
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(() => !hasSavedCredentials(user))
  const [isOpen, setIsOpen] = useState(false)
  const [capabilities, setCapabilities] = useState(capabilityOptions)

  const setOpen = () => setIsOpen((isOpen) => !isOpen)

  const addCapability = (value) => {
    setCapabilities((previous) => (previous.includes(value) ? previous : [...previous, value]))
    setCredentials((current) => ({
      ...current,
      capabilities: current.capabilities.includes(value)
        ? current.capabilities
        : [...current.capabilities, value],
    }))
  }


  useEffect(() => {
    setCredentials(fromUser(user))
    setPhone(user?.phone || '')
  }, [user?.credentials, user?.phone])

  useEffect(() => {
    if (!notice.text) return undefined
    const timer = window.setTimeout(() => setNotice({ text: '', error: false }), 5000)
    return () => window.clearTimeout(timer)
  }, [notice.text])

  const updateField = (field, value) =>
    setCredentials((current) => ({ ...current, [field]: value }))

  // Keep unsaved form edits when only the photo changes.
  const handlePhotoUpdated = (updated) =>
    setUser((current) => ({
      ...current,
      profilePicture: updated.profilePicture,
      profilePictureName: updated.profilePictureName,
    }))

  const startEditing = () => {
    setCredentials(fromUser(user))
    setPhone(user?.phone || '')
    setEditing(true)
  }

  const cancelEditing = () => {
    setCredentials(fromUser(user))
    setPhone(user?.phone || '')
    setNotice({ text: '', error: false })
    setEditing(false)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const userId = routeId || user?.id
    if (!userId) {
      setNotice({ text: 'Your account could not be identified. Please sign in again.', error: true })
      notify('error', 'Not signed in', 'Your account could not be identified. Please sign in again.')
      return
    }

    setSaving(true)
    setNotice({ text: '', error: false })
    try {
      const credentialsUpdated = await api.updateCredentials(userId, {
        ...credentials,
        experiences: credentials.experiences.map(({ id, ...item }) => item),
      })
      const updated = await api.updateUser(userId, { phone })
      setUser({
        ...updated,
        credentials: credentialsUpdated.credentials || updated.credentials,
      })
      setEditing(false)
      setNotice({ text: 'Your credentials were saved.', error: false })
      notify('success', 'Credentials saved', 'Your details were saved to your account.')
    } catch (requestError) {
      setNotice({ text: requestError.message, error: true })
      notify('error', 'Could not save credentials', requestError.message)
    } finally {
      setSaving(false)
    }
  }

  const updateExperience = (id, field, value) =>
    setCredentials((current) => ({
      ...current,
      experiences: current.experiences.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    }))

  const addExperience = () =>
    setCredentials((current) => ({
      ...current,
      experiences: [
        ...current.experiences,
        { id: String(Date.now()), company: '', role: '', start: '', end: '', details: '', reference: '' },
      ],
    }))

  const removeExperience = (id) =>
    setCredentials((current) => ({
      ...current,
      experiences: current.experiences.filter((item) => item.id !== id),
    }))

  const addSkill = () => {
    const skill = skillInput.trim()
    if (!skill || credentials.skills.includes(skill)) return
    setCredentials((current) => ({ ...current, skills: [...current.skills, skill] }))
    setSkillInput('')
  }

  const removeSkill = (skill) =>
    setCredentials((current) => ({
      ...current,
      skills: current.skills.filter((item) => item !== skill),
    }))

  const toggleCapability = (capability) =>
    setCredentials((current) => ({
      ...current,
      capabilities: current.capabilities.includes(capability)
        ? current.capabilities.filter((item) => item !== capability)
        : [...current.capabilities, capability],
    }))

  const age = ageFrom(credentials.birthday)
  const filledSteps = {
    personal: Boolean(credentials.birthday || credentials.address || phone),
    government: Boolean(credentials.sss || credentials.pagibig || credentials.philhealth),
    capabilities: credentials.capabilities.length > 0,
    work: Boolean(
      credentials.expectedSalary || credentials.notes ||
      credentials.availability !== 'Immediate' || credentials.workSetup !== 'On-site'
    ),
    skills: credentials.skills.length > 0,
    experience: credentials.experiences.length > 0,
  }

  return (
    <div className="user-page creds-page">

      <AddCapabilities 
      isOpen={isOpen}
      OnClose={() => setIsOpen(false)}
      onAdd={addCapability}
      capabilities={capabilityOptions}/>

      <header className="creds-header">
        <div>
          <p className="user-eyebrow">My account</p>
          <h1 className="user-title">Credentials</h1>
          <p className="user-subtitle">
            Add or update your details here. HR sees them when they review your application.
          </p>
        </div>
        {editing ? (
          <span className="status">Not saved yet</span>
        ) : (
          <button type="button" className="user-btn" onClick={startEditing}>
            <IoIosCreate size={18} aria-hidden="true" /> Edit credentials
          </button>
        )}
      </header>

      {notice.text && (
        <p role={notice.error ? 'alert' : 'status'} className="creds-notice">
          {notice.text}
        </p>
      )}

      {editing ? (
        <>
          <nav className="creds-guide" aria-label="Credentials sections">
            {guideSteps.map((step, index) => (
              <span className="creds-guide__item" key={step.id}>
                {index > 0 && <IoIosArrowForward className="creds-guide__arrow" size={14} aria-hidden="true" />}
                <a
                  href={`#${step.id}`}
                  className={`creds-guide__step${filledSteps[step.id] ? ' is-filled' : ''}`}
                >
                  <span className="creds-step" aria-hidden="true">{index + 1}</span>
                  {step.label}
                </a>
              </span>
            ))}
          </nav>

          <form className="creds-form" onSubmit={handleSubmit}>
            <div className="creds-columns">
              <div className="creds-column">
                <section id="personal" className="user-panel creds-section creds-personal" aria-labelledby="personal-heading">
                  <div className="creds-section__head">
                    <span className="creds-section__title">
                      <span className="creds-step" aria-hidden="true">1</span>
                      <h2 id="personal-heading">Personal details</h2>
                    </span>
                  </div>
                  <ProfilePhotoPicker user={user} onUpdated={handlePhotoUpdated} />
                  <div className="creds-grid">
                    <div className="user-field">
                      <label htmlFor="cred-birthday">Birthday</label>
                      <DatePicker
                        id="cred-birthday"
                        value={credentials.birthday}
                        max={todayISO()}
                        onChange={(birthday) => updateField('birthday', birthday)}
                      />
                    </div>
                    <div className="user-field">
                      <label htmlFor="cred-age">Age</label>
                      <output id="cred-age" className="creds-age">
                        {age === null ? '—' : `${age} years old`}
                      </output>
                    </div>
                    <div className="user-field creds-field--full">
                      <label htmlFor="cred-address">Address</label>
                      <textarea
                        id="cred-address"
                        rows={2}
                        value={credentials.address}
                        onChange={(event) => updateField('address', event.target.value)}
                      />
                    </div>
                    <div className="user-field creds-field--full">
                      <label htmlFor="cred-phone">Mobile number</label>
                      <input
                        id="cred-phone"
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                      />
                    </div>
                  </div>
                </section>

                <section id="government" className="user-panel creds-section" aria-labelledby="government-heading">
                  <div className="creds-section__head">
                    <span className="creds-section__title">
                      <span className="creds-step" aria-hidden="true">2</span>
                      <h2 id="government-heading">Government requirements</h2>
                    </span>
                    <p>You can add these now or after you’re hired.</p>
                  </div>
                  <div className="creds-grid">
                    <div className="user-field">
                      <label htmlFor="cred-sss">SSS number (Optional)</label>
                      <input id="cred-sss" type="text" value={credentials.sss} onChange={(event) => updateField('sss', event.target.value)} />
                    </div>
                    <div className="user-field">
                      <label htmlFor="cred-pagibig">Pag-IBIG number (Optional)</label>
                      <input id="cred-pagibig" type="text" value={credentials.pagibig} onChange={(event) => updateField('pagibig', event.target.value)} />
                    </div>
                    <div className="user-field creds-field--full">
                      <label htmlFor="cred-philhealth">PhilHealth number (Optional)</label>
                      <input id="cred-philhealth" type="text" value={credentials.philhealth} onChange={(event) => updateField('philhealth', event.target.value)} />
                    </div>
                  </div>
                  <p className="user-hint">Only HR can see these numbers. You can leave them blank for now.</p>
                </section>
              </div>

              <div className="creds-column">
                <section id="capabilities" className="user-panel creds-section" aria-labelledby="capabilities-heading">
                  <div className="creds-section__head">
                    <span className="creds-section__title">
                      <span className="creds-step" aria-hidden="true">3</span>
                      <h2 id="capabilities-heading">Capabilities</h2>
                    </span>
                    <span className="user-count">{credentials.capabilities.length} selected</span>
                  </div>
                  <div className="creds-checks">
                    {capabilities.map((capability) => (
                      <label key={capability} className="creds-check">
                        <input
                          type="checkbox"
                          checked={credentials.capabilities.includes(capability)}
                          onChange={() => toggleCapability(capability)}
                        />
                        <span>{capability}</span>
                      </label>
                    ))}
                  </div>
                  <button type='button' className='btn' onClick={() => setOpen()}>Add Capability</button>
                </section>


                <section id="work" className="user-panel creds-section" aria-labelledby="other-heading">
                  <div className="creds-section__head">
                    <span className="creds-section__title">
                      <span className="creds-step" aria-hidden="true">4</span>
                      <h2 id="other-heading">Work preferences</h2>
                    </span>
                    <span className="user-count">Optional</span>
                  </div>
                  <div className="creds-grid">
                    <div className="user-field">
                      <label htmlFor="cred-availability">Availability</label>
                      <select id="cred-availability" value={credentials.availability} onChange={(event) => updateField('availability', event.target.value)}>
                        <option>Immediate</option>
                        <option>Two weeks notice</option>
                        <option>Negotiable</option>
                      </select>
                    </div>
                    <div className="user-field">
                      <label htmlFor="cred-workSetup">Work setup</label>
                      <select id="cred-workSetup" value={credentials.workSetup} onChange={(event) => updateField('workSetup', event.target.value)}>
                        <option>On-site</option>
                        <option>Hybrid</option>
                        <option>Remote</option>
                      </select>
                    </div>
                    <div className="user-field">
                      <label htmlFor="cred-salary">Expected salary</label>
                      <input id="cred-salary" type="text" value={credentials.expectedSalary} onChange={(event) => updateField('expectedSalary', event.target.value)} />
                    </div>
                    <div className="user-field creds-field--full creds-notes">
                      <label htmlFor="cred-notes">Notes for HR (Optional)</label>
                      <textarea
                        id="cred-notes"
                        rows={2}
                        value={credentials.notes}
                        onChange={(event) => updateField('notes', event.target.value)}
                        placeholder="Example: preferred shift or start date"
                      />
                    </div>
                  </div>
                </section>

                <section id="skills" className="user-panel creds-section" aria-labelledby="skills-heading">
                  <div className="creds-section__head">
                    <span className="creds-section__title">
                      <span className="creds-step" aria-hidden="true">5</span>
                      <h2 id="skills-heading">Skills</h2>
                    </span>
                    <span className="user-count">{credentials.skills.length} added</span>
                  </div>
                  {credentials.skills.length === 0 ? (
                    <p className="creds-empty">You haven’t added any skills yet. Add one below.</p>
                  ) : (
                    <ul className="creds-tag-list">
                      {credentials.skills.map((skill) => (
                        <li key={skill} className="creds-tag">
                          {skill}
                          <button type="button" onClick={() => removeSkill(skill)} aria-label={`Remove ${skill}`}>
                            <span aria-hidden="true">&times;</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="creds-add-row">
                    <div className="user-field">
                      <label htmlFor="new-skill">Add a skill</label>
                      <input
                        id="new-skill"
                        type="text"
                        value={skillInput}
                        onChange={(event) => setSkillInput(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault()
                            addSkill()
                          }
                        }}
                        placeholder="e.g. Motorcycle diagnostics"
                      />
                    </div>
                    <button type="button" className="user-btn user-btn--ghost" onClick={addSkill}>
                      <IoIosAdd size={18} aria-hidden="true" /> Add skill
                    </button>
                  </div>
                </section>
              </div>

              <section id="experience" className="user-panel creds-section creds-section--wide" aria-labelledby="experience-heading">
                <div className="creds-section__head">
                  <span className="creds-section__title">
                    <span className="creds-step" aria-hidden="true">6</span>
                    <h2 id="experience-heading">Past experiences</h2>
                  </span>
                  <span className="user-count">{credentials.experiences.length} added</span>
                </div>
                {credentials.experiences.length === 0 ? (
                  <p className="creds-empty">No work experience added yet. Use “Add experience” for each previous job.</p>
                ) : null}
                {credentials.experiences.map((item, index) => (
                  <div key={item.id} className="creds-experience">
                    <div className="creds-experience__head">
                      <h3>Experience {index + 1}</h3>
                      <button
                        type="button"
                        className="creds-text-btn"
                        onClick={() => removeExperience(item.id)}
                        aria-label={`Remove experience ${index + 1}`}
                      >
                        <IoIosTrash size={16} aria-hidden="true" /> Remove
                      </button>
                    </div>
                    <div className="creds-grid">
                      <div className="user-field">
                        <label htmlFor={`company-${item.id}`}>Company</label>
                        <input id={`company-${item.id}`} type="text" value={item.company} onChange={(event) => updateExperience(item.id, 'company', event.target.value)} />
                      </div>
                      <div className="user-field">
                        <label htmlFor={`role-${item.id}`}>Position</label>
                        <input id={`role-${item.id}`} type="text" value={item.role} onChange={(event) => updateExperience(item.id, 'role', event.target.value)} />
                      </div>
                      <div className="user-field">
                        <label htmlFor={`start-${item.id}`}>From</label>
                        <DatePicker
                          id={`start-${item.id}`}
                          mode="month"
                          value={parseMonth(item.start)}
                          max={parseMonth(item.end) || thisMonthISO()}
                          onChange={(start) => updateExperience(item.id, 'start', start)}
                        />
                      </div>
                      <div className="user-field">
                        <label htmlFor={`end-${item.id}`}>To</label>
                        <DatePicker
                          id={`end-${item.id}`}
                          mode="month"
                          value={parseMonth(item.end)}
                          min={parseMonth(item.start) || undefined}
                          max={thisMonthISO()}
                          onChange={(end) => updateExperience(item.id, 'end', end)}
                        />
                      </div>
                      <div className="user-field creds-field--half">
                        <label htmlFor={`details-${item.id}`}>What did you do?</label>
                        <textarea id={`details-${item.id}`} rows={2} value={item.details} onChange={(event) => updateExperience(item.id, 'details', event.target.value)} />
                      </div>
                      <div className="user-field creds-field--half">
                        <label htmlFor={`reference-${item.id}`}>Contact reference</label>
                        <input
                          id={`reference-${item.id}`}
                          type="text"
                          maxLength={200}
                          placeholder="Name and mobile number"
                          value={item.reference || ''}
                          onChange={(event) => updateExperience(item.id, 'reference', event.target.value)}
                          aria-describedby={`reference-hint-${item.id}`}
                        />
                        <p className="user-field__hint" id={`reference-hint-${item.id}`}>
                          Someone we can contact to confirm this role. Optional.
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                <button type="button" className="user-btn user-btn--ghost" onClick={addExperience}>
                  <IoIosAdd size={18} aria-hidden="true" /> Add experience
                </button>
              </section>
            </div>

            <div className="creds-footer">
              <p className="user-hint">Everything here is optional. Save your changes so HR sees the latest details.</p>
              {hasSavedCredentials(user) && (
                <button type="button" className="user-btn user-btn--ghost" onClick={cancelEditing}>
                  Cancel
                </button>
              )}
              <button type="submit" className="user-btn" disabled={saving}>
                {saving ? 'Saving…' : 'Save credentials'}
              </button>
            </div>
          </form>
        </>
      ) : (
        <section className="user-panel creds-summary" aria-labelledby="credentials-summary-title">
          <div className="creds-summary__head">
            <div>
              <h2 id="credentials-summary-title">Your credentials</h2>
              <p className="user-hint">Saved to your account. HR sees these details when they review your application.</p>
            </div>
            <span className="status status--success">Saved</span>
          </div>

          <ProfilePhotoPicker user={user} onUpdated={handlePhotoUpdated} />

          <div className="creds-summary__grid">
            <div className="creds-summary__group">
              <h3>Personal details</h3>
              <dl className="creds-details">
                <Detail label="Birthday" value={formatFullDate(credentials.birthday)} />
                <Detail label="Age" value={age === null ? '' : `${age} years old`} />
                <Detail label="Mobile number" value={phone} />
                <Detail label="Address" value={credentials.address} wide />
              </dl>
            </div>

            <div className="creds-summary__group">
              <h3>Government requirements</h3>
              <dl className="creds-details">
                <Detail label="SSS number" value={credentials.sss} />
                <Detail label="Pag-IBIG number" value={credentials.pagibig} />
                <Detail label="PhilHealth number" value={credentials.philhealth} wide />
              </dl>
            </div>

            <div className="creds-summary__group">
              <h3>Work preferences</h3>
              <dl className="creds-details">
                <Detail label="Availability" value={credentials.availability} />
                <Detail label="Work setup" value={credentials.workSetup} />
                <Detail label="Expected salary" value={credentials.expectedSalary} />
                <Detail label="Notes for HR" value={credentials.notes} wide />
              </dl>
            </div>

            <div className="creds-summary__group">
              <h3>Capabilities &amp; skills</h3>
              {credentials.capabilities.length ? (
                <ul className="creds-tag-list" aria-label="Capabilities">
                  {credentials.capabilities.map((capability) => (
                    <li key={capability} className="creds-tag">{capability}</li>
                  ))}
                </ul>
              ) : (
                <p className="creds-empty">You haven’t selected any capabilities yet.</p>
              )}
              {credentials.skills.length ? (
                <ul className="creds-tag-list" aria-label="Skills">
                  {credentials.skills.map((skill) => (
                    <li key={skill} className="creds-tag">{skill}</li>
                  ))}
                </ul>
              ) : (
                <p className="creds-empty">You haven’t added any skills yet.</p>
              )}
            </div>

            <div className="creds-summary__group creds-summary__wide">
              <h3>Past experiences</h3>
              {credentials.experiences.length ? (
                <div className="creds-summary__experiences">
                  {credentials.experiences.map((item, index) => (
                    <article key={item.id || index} className="creds-summary__experience">
                      <h4>
                        {item.role || 'Job title not provided'}
                        {item.company ? ` · ${item.company}` : ''}
                      </h4>
                      <p className="creds-summary__period">
                        {formatMonth(item.start) || 'Start month not provided'} – {formatMonth(item.end) || 'Present'}
                      </p>
                      {item.details && <p className="creds-summary__detail">{item.details}</p>}
                      {item.reference && (
                        <p className="creds-summary__detail">
                          <strong>Contact reference:</strong> {item.reference}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="creds-empty">No work experience added yet.</p>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
