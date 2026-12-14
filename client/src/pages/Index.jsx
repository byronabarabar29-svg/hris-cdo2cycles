import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import './Index.css'
import { StickyApplyBar } from '../components/StickyApplyBar.jsx'
import logo from '../../media/images/logo.png';
import motormateLogo from '../../media/images/motormatelogo.jpg';
import ridefundLogo from '../../media/images/ridefund-mark.png';
import multibikesLogo from '../../media/images/multibikesLogo.png'
const summaryOf = (description = '') => {
  const text = String(description).replace(/\s+/g, ' ').trim()
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text
}

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }).format(
        new Date(value)
      )
    : ''

// The API stores lowercase type/status values; the cards show readable labels.
const toRole = (job) => ({
  id: job._id,
  title: job.title,
  department: job.department || 'General',
  type: job.type ? job.type.charAt(0).toUpperCase() + job.type.slice(1) : 'Full-time',
  location: job.location || 'Cagayan de Oro City',
  postedAt: job.createdAt,
  status: {
    label: job.status === 'open' ? 'Hiring now' : 'Closed',
    tone: job.status === 'open' ? 'success' : '',
  },
  summary: summaryOf(job.description),
})

// Sample reviews: replace `quote` and `detail` with real, permissioned quotes
// from Indeed, Glassdoor or your team, then set `sample: false` and fill in
// `source` (and optionally `sourceUrl`) so the card shows the real attribution.
const reviews = [
  {
    id: 1,
    quote:
      'I started as a helper on the shop floor. Two years later the company sent me to training and I am now a certified technician.',
    role: 'Motorcycle Technician',
    detail: '3 years with CDO 2 Cycles',
    sample: true,
  },
  {
    id: 2,
    quote:
      'The schedule is fixed, so I know exactly when I am off. That matters a lot when you have a family waiting at home.',
    role: 'Sales Associate',
    detail: 'Showroom team',
    sample: true,
  },
  {
    id: 3,
    quote:
      'What I appreciate most is that our team leads came up the same way we did. You can actually see the path in front of you.',
    role: 'Parts Clerk',
    detail: 'Parts counter',
    sample: true,
  },
  {
    id: 4,
    quote:
      'The staff discount sounds small until you are maintaining your own bike. Parts, gear and servicing add up fast.',
    role: 'Service Advisor',
    detail: 'Service department',
    sample: true,
  },
]

const initials = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()

// The other companies in the CDO 2 Cycles group. The source images are trimmed
// to their artwork, so each logo keeps its own proportion instead of being
// squeezed into a square. Names stay visible if an image ever fails to load.
const groupCompanies = [
  {
    id: 'motormate',
    name: 'Motormate',
    logo: motormateLogo,
    logoWidth: 1024,
    logoHeight: 206,
    variant: 'mark',
  },
  {
    id: 'ridefund',
    name: 'RideFund',
    logo: ridefundLogo,
    logoWidth: 273,
    logoHeight: 287,
    variant: 'mark',
  },
  {
    id: 'multibikes',
    name: 'multibikes',
    logo: multibikesLogo,
    logoWidth: 273,
    logoHeight: 287,
    variant: 'mark',
  },
]

// Four identical sets keep the belt filled on wide screens. Only the first set
// is exposed to assistive tech; the rest are visual copies for the loop.
const groupCarouselCopies = 4

export const Index = () => {
  const [selectedCity, setSelectedCity] = useState('all')
  const [jobs, setJobs] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setError('')
    const loadJobs = async () => {
      try {
        const data = await api.listJobs('?status=open')
        if (!active) return
        setJobs(data)
        setLoadState('ready')
      } catch (requestError) {
        if (!active) return
        setError(requestError.message)
        setLoadState('error')
      }
    }
    loadJobs()
    return () => {
      active = false
    }
  }, [reloadKey])

  const roles = useMemo(() => jobs.filter((job) => job.status === 'open').map(toRole), [jobs])
  const roleCities = useMemo(
    () => [...new Set(roles.map((role) => role.location))].sort((a, b) => a.localeCompare(b)),
    [roles]
  )

  const visibleRoles =
    selectedCity === 'all'
      ? roles
      : roles.filter((role) => role.location === selectedCity,)

  const stats = [
    { label: 'Open roles', value: `${visibleRoles.length}` },
    { label: 'Location', control: 'location' },
    { label: 'Schedule', value: 'Full-time' },
  ]

  const handleLocationChange = (event) => {
    setSelectedCity(event.target.value)
  }
  

  return (
    <div className='careers-page'>
      <a className='careers-skip' href='#main'>Skip to content</a>

      <main id='main' tabIndex={-1}>
        {/* Intro band: one headline, a short lead, two actions and key facts. */}
        <section className='careers-hero' aria-labelledby='hero-heading'>
          <div className='container careers-wrap careers-hero__inner'>
            <div className='careers-hero__copy'>
              <p className='careers-eyebrow'>
                <span className='careers-eyebrow__dot' aria-hidden='true' />
                Careers at CDO 2 Cycles
              </p>
              <h1 id='hero-heading'>
                Build your career with <span className='careers-highlight'>CDO 2 Cycles</span>
              </h1>
              <p className='careers-lead'>
                We keep Northern Mindanao riding. Join a team of technicians, sales
                people and parts specialists who take pride in the work.
              </p>
              <div className='careers-actions'>
                <a className='button accent' href='#roles'>View open roles</a>
                <Link className='careers-text-link' to='/login'>Already applied? Sign in</Link>
              </div>
              <dl className='careers-stats'>
                {stats.map((stat) => (
                  <div className='careers-stat' key={stat.label}>
                    <dt>{stat.label} 
                    </dt>
                    <dd>
                      {stat.control === 'location' ? (
                        <select
                          id='location-filter'
                          className='careers-filter__select careers-stat__select'
                          aria-label='Filter by location'
                          value={selectedCity}
                          onChange={handleLocationChange}
                        >
                          <option value='all'>All locations</option>
                          {roleCities.map((city) => (
                            <option key={city} value={city}>
                              {city}
                            </option>
                          ))}
                        </select>
                      ) : (
                        stat.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className='careers-hero__visual' aria-hidden='true'>
              <div className=''>
                <img src={logo} alt='' />
              </div>
            </div>
          </div>
        </section>

        {/* Group companies: the brands that make up CDO 2 Cycles. */}
        <section className='careers-group' aria-labelledby='group-heading'>
          <div className='container careers-wrap'>
            <div className='careers-group__panel'>
              <div className='careers-group__copy'>
                <p className='careers-eyebrow'>CDO 2 Cycles group</p>
                <h2 id='group-heading'>Meet our companies</h2>
                <p className='careers-group__lead'>
                  Motormate and RideFund are part of the CDO 2 Cycles group.
                </p>
              </div>
              <div className='careers-group__brands'>
                <div className='careers-group__viewport'>
                  <div className='careers-group__track'>
                    {Array.from({ length: groupCarouselCopies }, (_, copy) => (
                      <ul
                        className='careers-group__set'
                        key={copy}
                        aria-hidden={copy > 0 ? 'true' : undefined}
                      >
                        {groupCompanies.map((company) => (
                          <li className='careers-group__company' key={company.id}>
                            <span
                              className={`careers-group__logo careers-group__logo--${company.variant}`}
                            >
                              <img
                                src={company.logo}
                                alt=''
                                width={company.logoWidth}
                                height={company.logoHeight}
                              />
                            </span>
                            <span className='careers-group__name'>{company.name}</span>
                          </li>
                        ))}
                      </ul>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Open roles: one card per role. */}
        <section className='careers-section' id='roles' aria-labelledby='roles-heading'>
          <div className='container careers-wrap'>
            <div className='careers-section__head'>
              <div>
                <p className='careers-eyebrow'>Open positions</p>
                <h2>Open roles</h2>
              </div>
              <p className='careers-section__note'>
                {visibleRoles.length} position{visibleRoles.length === 1 ? '' : 's'}
              </p>
            </div>
            {loadState === 'error' && (
              <div className='careers-section__head' role='alert'>
                <p className='careers-section__note'>
                  We could not load open roles. {error} Check your connection and try again.
                </p>
                <button className='button' type='button' onClick={() => setReloadKey((key) => key + 1)}>
                  Retry
                </button>
              </div>
            )}
            {loadState === 'loading' && (
              <p className='careers-section__note' role='status'>Loading open roles…</p>
            )}
            {loadState === 'ready' && visibleRoles.length === 0 && (
              <p className='careers-section__note'>
                No open roles right now. Please check back soon.
              </p>
            )}
            <div className='careers-roles'>
              {visibleRoles.map((role) => (
                <article className='careers-role' key={role.id}>
                  <div className='careers-role__top'>
                    <div>
                      <p className='careers-role__dept'>{role.department}</p>
                      <h3>{role.title}</h3>
                    </div>
                    <span className={`status status--${role.status.tone}`}>{role.status.label}</span>
                  </div>
                  <ul className='careers-role__tags'>
                    <li>{role.type}</li>
                    <li>{role.location}</li>
                    {role.postedAt && <li>Posted {formatDate(role.postedAt)}</li>}
                  </ul>
                  <p className='careers-role__summary'>{role.summary}</p>
                  <Link
                    className='careers-role__apply'
                    to={`/apply?job=${role.id}`}
                  >
                    Apply for this role
                    <svg
                      className='careers-role__arrow'
                      width='16'
                      height='16'
                      viewBox='0 0 24 24'
                      fill='none'
                      aria-hidden='true'
                      focusable='false'
                    >
                      <path
                        d='M5 12h14M13 6l6 6-6 6'
                        stroke='currentColor'
                        strokeWidth='2'
                        strokeLinecap='round'
                        strokeLinejoin='round'
                      />
                    </svg>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Why work here: what the team says, pulled from review sites. */}
        <section className='careers-section careers-section--muted' id='why' aria-labelledby='why-heading'>
          <div className='container careers-wrap'>
            <div className='careers-section__head'>
              <div>
                <p className='careers-eyebrow'>Employee voices</p>
                <h2 id='why-heading'>Why work here</h2>
              </div>
              <p className='careers-section__note'>In their own words</p>
            </div>
            <div className='careers-reviews'>
              {reviews.map((review) => (
                <figure className='careers-review' key={review.id}>
                  <blockquote className='careers-review__quote'>
                    <p>{review.quote}</p>
                  </blockquote>
                  <figcaption className='careers-review__foot'>
                    <span className='careers-review__avatar' aria-hidden='true'>
                      {initials(review.role)}
                    </span>
                    <span className='careers-review__who'>
                      <strong>{review.role}</strong>
                      <span>{review.detail}</span>
                    </span>
                    {review.sample ? (
                      <span className='careers-review__tag careers-review__tag--sample'>
                        Sample review
                      </span>
                    ) : review.sourceUrl ? (
                      <a
                        className='careers-review__tag'
                        href={review.sourceUrl}
                        target='_blank'
                        rel='noopener noreferrer'
                      >
                        {review.source}
                      </a>
                    ) : (
                      <span className='careers-review__tag'>{review.source}</span>
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
            <p className='careers-reviews__links'>
              <span className='careers-reviews__label'>Read verified reviews on</span>
              <a
                href='https://ph.indeed.com/cmp/Cdo-2-Cycles-Marketing-Corporation/reviews'
                target='_blank'
                rel='noopener noreferrer'
              >
                Indeed
              </a>
              <span aria-hidden='true' className='careers-reviews__dot'>&middot;</span>
              <a
                href='https://www.glassdoor.com/Reviews/CDO-2-Cycles-Marketing-Reviews-E4915263.htm'
                target='_blank'
                rel='noopener noreferrer'
              >
                Glassdoor
              </a>
            </p>
          </div>
        </section>

        {/* Talent pool: message left, email form right. */}
        <section className='careers-section' id='talent' aria-labelledby='talent-heading'>
          <div className='container careers-wrap'>
            <div className='careers-cta'>
              <div className='careers-cta__copy'>
                <p className='careers-eyebrow'>Talent pool</p>
                <h2 className='text-white'>Don&rsquo;t see your role?</h2>
                <p>Leave your email and we&rsquo;ll contact you when a matching position opens.</p>
              </div>
              <form className='careers-cta__form' onSubmit={(event) => event.preventDefault()}>
                <div className='field'>
                  <label htmlFor='talent-email'>Email address</label>
                  <div className='careers-cta__row'>
                    <input
                      id='talent-email'
                      name='email'
                      type='email'
                      autoComplete='email'
                      placeholder='you@example.com'
                      required
                    />
                    <button type='submit' className='careers-cta__button'>Notify me</button>
                  </div>
                  <p className='hint'>We only use this to contact you about jobs.</p>
                </div>
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className='careers-footer'>
        <div className='container careers-wrap careers-footer__inner'>
          <div className='careers-footer__brand-col'>
            <img className='careers-footer__logo' src={logo} alt='' aria-hidden='true' />
            <div>
              <p className='careers-footer__brand text-white'>CDO 2 Cycles</p>
              <p className='careers-footer__meta'>Cagayan de Oro City, Philippines</p>
            </div>
          </div>
          <nav className='careers-footer__nav' aria-label='Footer'>
            <a href='#roles'>Open roles</a>
            <a href='#why'>Why work here</a>
            <a href='#talent'>Get in touch</a>
          </nav>
          <p className='careers-footer__copy'>
            &copy; {new Date().getFullYear()} CDO 2 Cycles
          </p>
        </div>
      </footer>
      {/* Phones/tablets: keeps "Apply now" in reach once the hero scrolls away. */}
      <StickyApplyBar hideWhen={['.careers-hero', '#roles', '.careers-footer']} />
    </div>
  )
}
