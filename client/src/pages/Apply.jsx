import React from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ApplicationForm } from '../components/ApplicationForm.jsx'
import { roleMeta, roles } from '../data/roles.js'
import './Index.css'
import './Apply.css'

export const Apply = () => {
  const [searchParams] = useSearchParams()
  const selectedRole = roles.find(
    (role) => String(role.id) === searchParams.get('role')
  )

  return (
    <div className='careers-page apply-page'>
      <a className='careers-skip' href='#main'>Skip to content</a>

      <main id='main' tabIndex={-1}>
        <section className='apply-hero' aria-labelledby='apply-heading'>
          <div className='container careers-wrap'>
            <Link className='apply-back' to='/'>
              <span aria-hidden='true'>&larr;</span> Back to careers
            </Link>
            <p className='careers-eyebrow'>
              <span className='careers-eyebrow__dot' aria-hidden='true' />
              Job application
            </p>
            <h1 id='apply-heading'>
              {selectedRole ? selectedRole.title : 'Apply for a role'}
            </h1>
            <p className='apply-lead'>
              {selectedRole
                ? roleMeta(selectedRole)
                : 'Choose the role you want to apply for. It takes about 2 minutes.'}
            </p>
          </div>
        </section>

        <section className='apply-body'>
          <div className='container careers-wrap apply-layout'>
            <div className='apply-card'>
              <h2>Application form</h2>
              <p className='apply-note'>
                Fields marked (required) must be filled in. Your details stay private and are
                only used to review your application.
              </p>
              <ApplicationForm role={selectedRole} />
            </div>

            <aside className='apply-aside' aria-labelledby='apply-next-heading'>
              <div>
                <h2 id='apply-next-heading'>What happens next</h2>
                <ol className='apply-steps'>
                  <li>We review your application and résumé.</li>
                  <li>If you are shortlisted, we contact you for an interview.</li>
                  <li>We email you the result within 5 working days.</li>
                </ol>
              </div>

              <section
                id='privacy'
                className='apply-privacy'
                aria-labelledby='apply-privacy-heading'
              >
                <h2 id='apply-privacy-heading'>Privacy notice</h2>
                <p>
                  CDO 2 Cycles collects the details and files you send here to review your job
                  application. We keep them for up to 12 months, then delete them unless you
                  agree to a longer period. You can ask us to correct or delete your data by
                  contacting the HR team.
                </p>
              </section>
            </aside>
          </div>
        </section>
      </main>
    </div>
  )
}
