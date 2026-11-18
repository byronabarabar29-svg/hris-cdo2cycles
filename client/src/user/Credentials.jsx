import { useRef, useState } from 'react'
import { IoIosAdd, IoIosCloudUpload, IoIosDocument, IoIosTrash } from 'react-icons/io'
import './User.css'
import './Credentials.css'

/* Sample data only — no API calls. Everything here is a local preview. */
const samplePersonal = {
  fullName: 'Juan Dela Cruz',
  email: 'juan.delacruz@example.com',
  mobile: '0917 123 4567',
  address: 'Gusa Highway, Cagayan de Oro City',
  birthDate: '1996-04-12',
  emergencyContact: 'Maria Dela Cruz · 0918 555 0101',
}

const sampleExperience = [
  {
    id: 1,
    company: 'Yamaha CDO Service Center',
    role: 'Service Technician',
    start: '2021-06',
    end: '2026-10',
    details: 'Diagnosed and repaired motorcycles, maintained service records and coordinated with the parts team.',
  },
  {
    id: 2,
    company: 'Motorshop Express',
    role: 'Assistant Mechanic',
    start: '2018-03',
    end: '2021-05',
    details: 'Supported routine maintenance, parts inventory and customer handover.',
  },
]

const sampleSkills = [
  'Motorcycle diagnostics',
  'Engine repair',
  'Customer service',
  'Parts inventory',
]

const capabilityOptions = [
  'Valid driver’s license',
  'Available for weekend shifts',
  'Willing to travel',
  'Can lift heavy equipment',
]

const sampleOther = {
  availability: 'Immediate',
  workSetup: 'On-site',
  expectedSalary: '₱18,000 – ₱22,000',
  notes: 'Available for a trade test any weekday morning. Can provide TESDA certificate and character references on request.',
}

const sampleFiles = [
  { id: 1, name: 'Juan Dela Cruz - Resume.pdf', size: '248 KB' },
  { id: 2, name: 'TESDA Certificate.pdf', size: '640 KB' },
]

const formatSize = (bytes) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`

export const Credentials = () => {
  const [personal, setPersonal] = useState(samplePersonal)
  const [experiences, setExperiences] = useState(sampleExperience)
  const [skills, setSkills] = useState(sampleSkills)
  const [skillInput, setSkillInput] = useState('')
  const [capabilities, setCapabilities] = useState(capabilityOptions.slice(0, 2))
  const [other, setOther] = useState(sampleOther)
  const [files, setFiles] = useState(sampleFiles)
  const [notice, setNotice] = useState('')
  const fileInputRef = useRef(null)

  const updatePersonal = (field, value) =>
    setPersonal((current) => ({ ...current, [field]: value }))

  const updateOther = (field, value) =>
    setOther((current) => ({ ...current, [field]: value }))

  const updateExperience = (id, field, value) =>
    setExperiences((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    )

  const addExperience = () =>
    setExperiences((current) => [
      ...current,
      { id: Date.now(), company: '', role: '', start: '', end: '', details: '' },
    ])

  const removeExperience = (id) =>
    setExperiences((current) => current.filter((item) => item.id !== id))

  const addSkill = () => {
    const skill = skillInput.trim()
    if (!skill || skills.includes(skill)) return
    setSkills((current) => [...current, skill])
    setSkillInput('')
  }

  const removeSkill = (skill) =>
    setSkills((current) => current.filter((item) => item !== skill))

  const toggleCapability = (capability) =>
    setCapabilities((current) =>
      current.includes(capability)
        ? current.filter((item) => item !== capability)
        : [...current, capability],
    )

  const addFiles = (pickedFiles) => {
    const picked = Array.from(pickedFiles ?? [])
    if (picked.length === 0) return
    setFiles((current) => [
      ...current,
      ...picked.map((file) => ({
        id: `${file.name}-${file.lastModified}-${current.length}`,
        name: file.name,
        size: formatSize(file.size),
      })),
    ])
    setNotice('File added to the preview — nothing was uploaded.')
  }

  const handleFiles = (event) => {
    addFiles(event.target.files)
    event.target.value = ''
  }

  const removeFile = (id) =>
    setFiles((current) => current.filter((file) => file.id !== id))

  const handleSubmit = (event) => {
    event.preventDefault()
    setNotice('Preview only — your credentials were not saved.')
  }

  return (
    <div className="user-page creds-page">
      <header className="creds-header">
        <div>
          <p className="user-eyebrow">My account</p>
          <h1 className="user-title">Credentials</h1>
          <p className="user-subtitle">
            Complete your employment profile so HR can review your experience, skills and documents.
          </p>
        </div>
        <span className="status status--warning">Draft</span>
      </header>

      {notice && (
        <p role="status" className="creds-notice">
          {notice}
        </p>
      )}

      <form className="creds-form" onSubmit={handleSubmit}>
        {/* 1. Personal details */}
        <section className="user-panel creds-section" aria-labelledby="personal-heading">
          <div className="creds-section__head">
            <h2 id="personal-heading">Personal details</h2>
            <p>Used by HR to contact you.</p>
          </div>
          <div className="creds-grid">
            <div className="user-field creds-field--full">
              <label htmlFor="cred-fullName">Full name (required)</label>
              <input
                id="cred-fullName"
                type="text"
                autoComplete="name"
                value={personal.fullName}
                onChange={(event) => updatePersonal('fullName', event.target.value)}
                required
              />
            </div>
            <div className="user-field">
              <label htmlFor="cred-email">Email address (required)</label>
              <input
                id="cred-email"
                type="email"
                autoComplete="email"
                value={personal.email}
                onChange={(event) => updatePersonal('email', event.target.value)}
                required
              />
            </div>
            <div className="user-field">
              <label htmlFor="cred-mobile">Mobile number (required)</label>
              <input
                id="cred-mobile"
                type="tel"
                autoComplete="tel"
                value={personal.mobile}
                onChange={(event) => updatePersonal('mobile', event.target.value)}
                required
              />
            </div>
            <div className="user-field creds-field--full">
              <label htmlFor="cred-address">Address (optional)</label>
              <input
                id="cred-address"
                type="text"
                autoComplete="street-address"
                value={personal.address}
                onChange={(event) => updatePersonal('address', event.target.value)}
              />
            </div>
            <div className="user-field">
              <label htmlFor="cred-birthDate">Date of birth (optional)</label>
              <input
                id="cred-birthDate"
                type="date"
                value={personal.birthDate}
                onChange={(event) => updatePersonal('birthDate', event.target.value)}
              />
            </div>
            <div className="user-field">
              <label htmlFor="cred-emergency">Emergency contact (optional)</label>
              <input
                id="cred-emergency"
                type="text"
                value={personal.emergencyContact}
                onChange={(event) => updatePersonal('emergencyContact', event.target.value)}
              />
            </div>
          </div>
        </section>

        {/* 2. Past experiences */}
        <section className="user-panel creds-section" aria-labelledby="experience-heading">
          <div className="creds-section__head">
            <h2 id="experience-heading">Past experiences</h2>
            <span className="user-count">{experiences.length} entries</span>
          </div>
          {experiences.map((item, index) => (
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
                  <label htmlFor={`company-${item.id}`}>Company (optional)</label>
                  <input
                    id={`company-${item.id}`}
                    type="text"
                    value={item.company}
                    onChange={(event) => updateExperience(item.id, 'company', event.target.value)}
                  />
                </div>
                <div className="user-field">
                  <label htmlFor={`role-${item.id}`}>Position (optional)</label>
                  <input
                    id={`role-${item.id}`}
                    type="text"
                    value={item.role}
                    onChange={(event) => updateExperience(item.id, 'role', event.target.value)}
                  />
                </div>
                <div className="user-field">
                  <label htmlFor={`start-${item.id}`}>From (optional)</label>
                  <input
                    id={`start-${item.id}`}
                    type="month"
                    value={item.start}
                    onChange={(event) => updateExperience(item.id, 'start', event.target.value)}
                  />
                </div>
                <div className="user-field">
                  <label htmlFor={`end-${item.id}`}>To (optional)</label>
                  <input
                    id={`end-${item.id}`}
                    type="month"
                    value={item.end}
                    onChange={(event) => updateExperience(item.id, 'end', event.target.value)}
                  />
                </div>
                <div className="user-field creds-field--full">
                  <label htmlFor={`details-${item.id}`}>What did you do? (optional)</label>
                  <textarea
                    id={`details-${item.id}`}
                    rows={2}
                    value={item.details}
                    onChange={(event) => updateExperience(item.id, 'details', event.target.value)}
                  />
                </div>
              </div>
            </div>
          ))}
          <button type="button" className="user-btn user-btn--ghost" onClick={addExperience}>
            <IoIosAdd size={18} aria-hidden="true" /> Add experience
          </button>
        </section>

        {/* 3. Skills */}
        <section className="user-panel creds-section" aria-labelledby="skills-heading">
          <div className="creds-section__head">
            <h2 id="skills-heading">Skills</h2>
            <p>Add the skills most relevant to the role.</p>
          </div>
          {skills.length > 0 ? (
            <ul className="creds-tag-list">
              {skills.map((skill) => (
                <li key={skill} className="creds-tag">
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    aria-label={`Remove ${skill}`}
                  >
                    <span aria-hidden="true">&times;</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="creds-empty">No skills added yet.</p>
          )}
          <div className="creds-add-row">
            <div className="user-field">
              <label htmlFor="new-skill">Add a skill (optional)</label>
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
                placeholder="e.g. Welding"
              />
            </div>
            <button type="button" className="user-btn user-btn--ghost" onClick={addSkill}>
              <IoIosAdd size={18} aria-hidden="true" /> Add skill
            </button>
          </div>
        </section>

        {/* 4. Capabilities */}
        <section className="user-panel creds-section" aria-labelledby="capabilities-heading">
          <div className="creds-section__head">
            <h2 id="capabilities-heading">Capabilities</h2>
            <p>Select all that apply.</p>
          </div>
          <div className="creds-checks">
            {capabilityOptions.map((capability) => (
              <label key={capability} className="creds-check">
                <input
                  type="checkbox"
                  checked={capabilities.includes(capability)}
                  onChange={() => toggleCapability(capability)}
                />
                <span>{capability}</span>
              </label>
            ))}
          </div>
        </section>

        {/* 5. Other details the company needs */}
        <section className="user-panel creds-section" aria-labelledby="other-heading">
          <div className="creds-section__head">
            <h2 id="other-heading">Other company needs</h2>
            <p>Anything else HR should know.</p>
          </div>
          <div className="creds-grid">
            <div className="user-field">
              <label htmlFor="cred-availability">Availability (optional)</label>
              <select
                id="cred-availability"
                value={other.availability}
                onChange={(event) => updateOther('availability', event.target.value)}
              >
                <option>Immediate</option>
                <option>Two weeks notice</option>
                <option>Negotiable</option>
              </select>
            </div>
            <div className="user-field">
              <label htmlFor="cred-workSetup">Preferred work setup (optional)</label>
              <select
                id="cred-workSetup"
                value={other.workSetup}
                onChange={(event) => updateOther('workSetup', event.target.value)}
              >
                <option>On-site</option>
                <option>Hybrid</option>
                <option>Remote</option>
              </select>
            </div>
            <div className="user-field">
              <label htmlFor="cred-salary">Expected salary (optional)</label>
              <input
                id="cred-salary"
                type="text"
                value={other.expectedSalary}
                onChange={(event) => updateOther('expectedSalary', event.target.value)}
              />
            </div>
            <div className="user-field creds-field--full">
              <label htmlFor="cred-notes">Additional notes (optional)</label>
              <textarea
                id="cred-notes"
                rows={3}
                value={other.notes}
                onChange={(event) => updateOther('notes', event.target.value)}
                placeholder="Certificates, references, schedule preferences..."
              />
            </div>
          </div>
        </section>

        {/* 6. File upload */}
        <section className="user-panel creds-section" aria-labelledby="files-heading">
          <div className="creds-section__head">
            <h2 id="files-heading">File upload</h2>
            <span className="user-count">{files.length} files</span>
          </div>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            multiple
            tabIndex={-1}
            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
            aria-label="Upload credentials"
            onChange={handleFiles}
          />
          <div
            className="creds-upload"
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              addFiles(event.dataTransfer.files)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                fileInputRef.current?.click()
              }
            }}
          >
            <IoIosCloudUpload size={36} className="creds-upload__icon" aria-hidden="true" />
            <strong>Choose files or drag them here</strong>
            <span>PDF, DOCX, PNG or JPG · 10 MB maximum · preview only</span>
          </div>
          {files.length > 0 ? (
            <ul className="creds-files">
              {files.map((file) => (
                <li key={file.id} className="creds-file">
                  <IoIosDocument size={22} aria-hidden="true" />
                  <div className="creds-file__info">
                    <strong>{file.name}</strong>
                    <span>{file.size} · sample file</span>
                  </div>
                  <button
                    type="button"
                    className="creds-text-btn"
                    onClick={() => removeFile(file.id)}
                    aria-label={`Remove ${file.name}`}
                  >
                    <IoIosTrash size={16} aria-hidden="true" /> Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="creds-empty">No files added yet.</p>
          )}
        </section>

        <div className="creds-footer">
          <p className="user-hint">Preview only — nothing is saved or uploaded.</p>
          <button type="submit" className="user-btn">
            Save credentials
          </button>
        </div>
      </form>
    </div>
  )
}
