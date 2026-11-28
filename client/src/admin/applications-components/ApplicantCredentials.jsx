import { useEffect, useState } from 'react'
import { api } from '../../api.js'
import './ApplicantCredentials.css'

const initialsOf = (applicant) =>
  `${applicant?.firstName?.charAt(0) || ''}${applicant?.lastName?.charAt(0) || ''}`.toUpperCase() || 'CD'

const nameOf = (applicant) =>
  [applicant?.firstName, applicant?.lastName].filter(Boolean).join(' ')

const formatFullDate = (value) => {
  const date = String(value || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return ''
  const [year, month, day] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-PH', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(year, month - 1, day))
}

const formatMonth = (value) => {
  const month = String(value || '').slice(0, 7)
  if (!/^\d{4}-\d{2}$/.test(month)) return ''
  const [year, index] = month.split('-').map(Number)
  return new Intl.DateTimeFormat('en-PH', { month: 'short', year: 'numeric' }).format(
    new Date(year, index - 1, 1)
  )
}

const ageFrom = (value) => {
  const date = String(value || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const [year, month, day] = date.split('-').map(Number)
  const born = new Date(year, month - 1, day)
  const today = new Date()
  if (Number.isNaN(born.getTime()) || born > today) return null
  let age = today.getFullYear() - year
  if (today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day)) {
    age -= 1
  }
  return age >= 0 && age < 120 ? age : null
}

const Row = ({ label, value, wide = false }) => (
  <div className={`app-creds__row${wide ? ' app-creds__row--wide' : ''}`}>
    <dt className="app-creds__label">{label}</dt>
    <dd className={`app-creds__value${value ? '' : ' app-creds__value--empty'}`}>{value || '—'}</dd>
  </div>
)

/** Native disclosure: HR can open or collapse each group, and everything stays
    keyboard accessible without extra JavaScript. */
const Group = ({ title, children, wide = false }) => (
  <details className={`app-creds__group${wide ? ' app-creds__group--wide' : ''}`} open>
    <summary className="app-creds__group-title">{title}</summary>
    <div className="app-creds__group-body">{children}</div>
  </details>
)

const Tags = ({ items, label }) =>
  items?.length ? (
    <ul className="app-creds__tags" aria-label={label}>
      {items.map((item) => (
        <li key={item} className="app-creds__tag">
          {item}
        </li>
      ))}
    </ul>
  ) : (
    <p className="app-creds__empty">No {label.toLowerCase()} added yet.</p>
  )

/** Read-only credentials saved on the applicant's account, shown to HR. */
export const ApplicantCredentials = ({
  applicant,
  loading = false,
  className = 'mt-(--space-16) pt-(--space-16) border-t border-(--border)',
}) => {
  const credentials = applicant?.credentials
  const hasCredentials = Boolean(
    credentials && (
      credentials.birthday || credentials.address || credentials.sss ||
      credentials.pagibig || credentials.philhealth || credentials.notes ||
      credentials.expectedSalary || credentials.experiences?.length ||
      credentials.skills?.length || credentials.capabilities?.length
    )
  )
  const age = credentials ? ageFrom(credentials.birthday) : null
  const [photoUrl, setPhotoUrl] = useState('')

  useEffect(() => {
    let active = true
    let url = ''
    if (!applicant?.id || !applicant?.profilePicture) {
      setPhotoUrl('')
      return () => {
        active = false
      }
    }

    api.getProfilePhoto(applicant.id)
      .then((blob) => {
        if (!active) return
        url = URL.createObjectURL(blob)
        setPhotoUrl(url)
      })
      .catch(() => {
        if (active) setPhotoUrl('')
      })

    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [applicant?.id, applicant?.profilePicture])

  return (
    <section
      aria-labelledby="applicant-credentials-heading"
      className={className}
    >
      <div className="app-creds__head">
        <div className="app-creds__identity">
          <div className="app-creds__avatar" aria-hidden="true">
            {photoUrl ? <img src={photoUrl} alt="" /> : <span>{initialsOf(applicant)}</span>}
          </div>
          <div className="app-creds__identity-text">
            <h2 id="applicant-credentials-heading" className="app-creds__title">
              Applicant details
            </h2>
            {nameOf(applicant) && (
              <p className="app-creds__identity-name">{nameOf(applicant)}</p>
            )}
          </div>
        </div>
        {hasCredentials && <span className="status status--success">Details saved</span>}
      </div>

      {loading ? (
        <p className="app-creds__message" role="status">Loading saved details…</p>
      ) : !hasCredentials ? (
        <p className="app-creds__message">
          This applicant hasn’t saved any details yet. They can add them on their Credentials page.
        </p>
      ) : (
        <div className="app-creds__grid">
          <Group title="Applicant credentials">
            <dl className="app-creds__rows">
              <Row label="Birthday" value={formatFullDate(credentials.birthday)} />
              <Row label="Age" value={age === null ? '' : `${age} years old`} />
              <Row label="Mobile number" value={applicant.phone} />
              <Row label="Address" value={credentials.address} wide />
            </dl>
          </Group>

          <Group title="Government requirements">
            <dl className="app-creds__rows">
              <Row label="SSS number" value={credentials.sss} />
              <Row label="Pag-IBIG number" value={credentials.pagibig} />
              <Row label="PhilHealth number" value={credentials.philhealth} wide />
            </dl>
          </Group>

          <Group title="Work preferences">
            <dl className="app-creds__rows">
              <Row label="Availability" value={credentials.availability} />
              <Row label="Work setup" value={credentials.workSetup} />
              <Row label="Expected salary" value={credentials.expectedSalary} />
              <Row label="Notes for HR" value={credentials.notes} wide />
            </dl>
          </Group>

          <Group title="Capabilities & skills">
            <h4 className="app-creds__label">Capabilities</h4>
            <Tags items={credentials.capabilities} label="Capabilities" />
            <h4 className="app-creds__label">Skills</h4>
            <Tags items={credentials.skills} label="Skills" />
          </Group>

          <Group title="Past experiences" wide>
            {credentials.experiences?.length ? (
              <ul className="app-creds__experiences">
                {credentials.experiences.map((item, index) => (
                  <li
                    key={`${item.role || 'role'}-${index}`}
                    className="app-creds__experience"
                  >
                    <h4 className="app-creds__experience-title">
                      {item.role || 'Job title not provided'}
                      {item.company ? ` · ${item.company}` : ''}
                    </h4>
                    <p className="app-creds__period">
                      {formatMonth(item.start) || 'Start month not provided'} – {formatMonth(item.end) || 'Present'}
                    </p>
                    {item.details && (
                      <p className="app-creds__detail">{item.details}</p>
                    )}
                    {item.reference && (
                      <p className="app-creds__detail">
                        <strong>Contact reference:</strong> {item.reference}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="app-creds__empty">No work experience added yet.</p>
            )}
          </Group>
        </div>
      )}
    </section>
  )
}
