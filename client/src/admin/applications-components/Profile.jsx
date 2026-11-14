import React from 'react'
import { Link, useParams } from 'react-router-dom'
import { applications } from '../pages/AdminApplications.jsx'

const Profile = () => {
  const { id } = useParams()
  const application = applications.find((item) => String(item.id) === id)

  if (!application) {
    return (
      <main id="main" className="max-w-(--container-max) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
        <Link
          to="/admin/applications"
          className="inline-flex min-h-11 items-center text-sm font-bold text-(--brand) underline underline-offset-4 hover:text-(--brand-deep)"
        >
          Back to applications
        </Link>
        <section
          aria-labelledby="application-not-found"
          className="mt-(--space-16) bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
        >
          <h1
            id="application-not-found"
            className="text-2xl font-extrabold uppercase text-(--brand)"
          >
            Application not found
          </h1>
          <p className="mt-(--space-16) text-sm text-(--ink)">
            This application is not in the sample list. Return to applications and choose an application to view.
          </p>
        </section>
      </main>
    )
  }

  return (
    <main id="main" className="max-w-(--container-max) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <Link
        to="/admin/applications"
        className="inline-flex min-h-11 items-center text-sm font-bold text-(--brand) underline underline-offset-4 hover:text-(--brand-deep)"
      >
        Back to applications
      </Link>

      <header className="mt-(--space-16) mb-(--space-24)">
        <p className="text-sm text-(--muted)">Application profile</p>
        <h1 className="mt-(--space-8) text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
          {application.name}
        </h1>
        <p className="mt-(--space-8) text-sm text-(--muted)">Applied for {application.job}</p>
      </header>

      <section
        aria-labelledby="application-details-heading"
        className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
      >
        <div className="flex flex-wrap items-center justify-between gap-(--space-8) pb-(--space-16) border-b border-(--border)">
          <h2
            id="application-details-heading"
            className="text-lg font-bold uppercase text-(--ink)"
          >
            Application details
          </h2>
          <span className={`status ${application.badge}`}>{application.status}</span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-(--space-24) gap-y-(--space-16) py-(--space-24)">
          <div>
            <dt className="text-xs font-bold uppercase text-(--muted)">Application ID</dt>
            <dd className="mt-(--space-8) text-sm text-(--ink)">{application.id}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-(--muted)">Email</dt>
            <dd className="mt-(--space-8) text-sm text-(--ink) break-all">{application.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-(--muted)">Mobile</dt>
            <dd className="mt-(--space-8) text-sm text-(--ink)">{application.mobile}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-(--muted)">Job</dt>
            <dd className="mt-(--space-8) text-sm text-(--ink)">{application.job}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase text-(--muted)">Received</dt>
            <dd className="mt-(--space-8) text-sm text-(--ink)">{application.received}</dd>
          </div>
        </dl>

        <div className="border-t border-(--border) pt-(--space-24)">
          <h2 className="text-sm font-bold uppercase text-(--muted)">Applicant note</h2>
          <p className="mt-(--space-8) text-sm leading-relaxed text-(--ink)">{application.note}</p>
        </div>
      </section>
    </main>
  )
}

export default Profile