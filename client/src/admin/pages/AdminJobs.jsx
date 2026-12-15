import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  IoIosAdd,
  IoIosArrowDown,
  IoIosCreate,
  IoIosCloseCircle,
  IoIosTrash,
} from 'react-icons/io'
import Swal from 'sweetalert2'
import { api } from '../../api.js'
import { SkeletonList } from '../../components/SkeletonList.jsx'
import { notify } from '../../utils/notify.js'
import { useSession } from '../../layout/SessionGuard.jsx'
import { isManager } from '../../utils/roles.js'
import { badgeForStatus } from '../applications-components/ApplicationTimeline'
import '../admin-modal.css'

const rowActions = [
  { label: 'Edit', icon: IoIosCreate, className: 'text-(--brand) hover:bg-(--info-bg)' },
  { label: 'Close', icon: IoIosCloseCircle, className: 'text-(--warning) hover:bg-(--warning-bg)' },
  { label: 'Delete', icon: IoIosTrash, className: 'text-(--danger) hover:bg-(--danger-bg)' },
]

const jobTypes = ['Full-time', 'Part-time', 'Contract', 'Internship']
const jobStatuses = ['Open', 'Closed']
const emptyJobForm = {
  title: '',
  department: '',
  location: '',
  type: 'Full-time',
  status: 'Open',
  description: '',
}

const formFromJob = (job) => ({
  title: job.title || '',
  department: job.department || '',
  location: job.location || '',
  type: job.type ? job.type.charAt(0).toUpperCase() + job.type.slice(1) : 'Full-time',
  status: job.status === 'closed' ? 'Closed' : 'Open',
  description: job.description || '',
})

const payloadFromForm = (form) => ({
  title: form.title.trim(),
  department: form.department.trim(),
  location: form.location.trim(),
  type: form.type.toLowerCase(),
  status: form.status.toLowerCase(),
  description: form.description.trim(),
})

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }).format(
        new Date(value)
      )
    : '—'

const nameOf = (application) =>
  application.name || `${application.firstName || ''} ${application.lastName || ''}`.trim()

const initialsOf = (name) =>
  String(name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

const updateField = (setter) => (event) => {
  const { name, value } = event.target
  setter((current) => ({ ...current, [name]: value }))
}

/* Reused by both the Edit and Post job dialogs. Field ids are prefixed so
   two dialogs can exist in the DOM without duplicate ids. */
const JobFormFields = ({ formId, values, onChange }) => (
  <>
    <div className="admin-modal__field admin-modal__field--full">
      <label htmlFor={`${formId}-title`}>Job title (required)</label>
      <input
        id={`${formId}-title`}
        name="title"
        type="text"
        value={values.title}
        onChange={onChange}
        required
        placeholder="e.g. Service Mechanic"
      />
    </div>
    <div className="admin-modal__field">
      <label htmlFor={`${formId}-department`}>Department (optional)</label>
      <input
        id={`${formId}-department`}
        name="department"
        type="text"
        value={values.department}
        onChange={onChange}
        placeholder="e.g. Service"
      />
    </div>
    <div className="admin-modal__field">
      <label htmlFor={`${formId}-location`}>Location (optional)</label>
      <input
        id={`${formId}-location`}
        name="location"
        type="text"
        value={values.location}
        onChange={onChange}
        placeholder="e.g. Gusa Highway branch"
      />
    </div>
    <div className="admin-modal__field">
      <label htmlFor={`${formId}-type`}>Employment type</label>
      <select id={`${formId}-type`} name="type" value={values.type} onChange={onChange}>
        {jobTypes.map((type) => (
          <option key={type}>{type}</option>
        ))}
      </select>
    </div>
    <div className="admin-modal__field">
      <label htmlFor={`${formId}-status`}>Status</label>
      <select id={`${formId}-status`} name="status" value={values.status} onChange={onChange}>
        {jobStatuses.map((status) => (
          <option key={status}>{status}</option>
        ))}
      </select>
    </div>
    <div className="admin-modal__field admin-modal__field--full">
      <label htmlFor={`${formId}-description`}>Description (required)</label>
      <textarea
        id={`${formId}-description`}
        name="description"
        rows={3}
        value={values.description}
        onChange={onChange}
        required
        placeholder="Summarize the role, responsibilities, and requirements."
      />
    </div>
  </>
)

export const AdminJobs = () => {
  const { user } = useSession()
  const canEditJobs = isManager(user)
  const [jobList, setJobList] = useState([])
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [editingJob, setEditingJob] = useState(null)
  const [editForm, setEditForm] = useState(emptyJobForm)
  const [postForm, setPostForm] = useState(emptyJobForm)
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [expandedJobId, setExpandedJobId] = useState(null)
  const [applicantList, setApplicantList] = useState([])
  const [applicantState, setApplicantState] = useState('idle')
  const [applicantError, setApplicantError] = useState('')
  const [applicantReloadKey, setApplicantReloadKey] = useState(0)
  const editDialogRef = useRef(null)
  const postDialogRef = useRef(null)
  const editTriggerRef = useRef(null)
  const postTriggerRef = useRef(null)

  useEffect(() => {
    let active = true
    setLoadState('loading')
    setExpandedJobId(null)
    const loadJobs = async () => {
      try {
        const data = await api.listJobs()
        if (!active) return
        setJobList(data)
        setLoadState('ready')
      } catch (requestError) {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
      }
    }
    loadJobs()
    return () => {
      active = false
    }
  }, [reloadKey])

  /* Applicant names are personal data, so load them only when HR expands a
     job. The applications endpoint is staff-only and already filters by job. */
  useEffect(() => {
    if (!expandedJobId) return
    let active = true
    setApplicantState('loading')
    setApplicantError('')
    const loadApplicants = async () => {
      try {
        const data = await api.listApplications(`?job=${encodeURIComponent(expandedJobId)}`)
        if (!active) return
        setApplicantList(
          Array.isArray(data?.applications)
            ? data.applications
            : Array.isArray(data?.items)
              ? data.items
              : Array.isArray(data)
                ? data
                : []
        )
        setApplicantState('ready')
      } catch (requestError) {
        if (!active) return
        setApplicantError(requestError.message)
        setApplicantState('error')
      }
    }
    loadApplicants()
    return () => {
      active = false
    }
  }, [expandedJobId, applicantReloadKey])

  const runAction = async (action, success) => {
    setBusy(true)
    setActionError('')
    try {
      const result = await action()
      if (success) notify('success', success.title, success.text)
      return { ok: true, result }
    } catch (error) {
      setActionError(error.message)
      notify('error', 'Action failed', error.message)
      return { ok: false, result: null }
    } finally {
      setBusy(false)
    }
  }

  const openEdit = (job, event) => {
    setEditingJob(job)
    setEditForm(formFromJob(job))
    setActionError('')
    editTriggerRef.current = event.currentTarget
    editDialogRef.current?.showModal()
  }

  const closeEdit = () => editDialogRef.current?.close()


  const openPost = (event) => {
    setPostForm({ ...emptyJobForm })
    setActionError('')
    postTriggerRef.current = event.currentTarget
    postDialogRef.current?.showModal()
  }

  const closePost = () => postDialogRef.current?.close()

  const confirmAction = async (job, action) => {
    const isDelete = action === 'delete'
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: isDelete ? 'Delete job' : 'Close job',
      text: isDelete
        ? `Delete ${job.title}? Applications already received will remain as history.`
        : `Close ${job.title}? It will no longer appear as open on the careers page.`,
      showCancelButton: true,
      confirmButtonText: isDelete ? 'Delete job' : 'Close job',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      focusCancel: isDelete,
    })
    if (!isConfirmed) return

    const result = await runAction(
      () =>
        isDelete
          ? api.deleteJob(job._id)
          : api.updateJob(job._id, { status: 'closed' }),
      isDelete
        ? {
            title: 'Job deleted',
            text: `${job.title} was removed. Applications already received remain as history.`,
          }
        : {
            title: 'Job closed',
            text: `${job.title} no longer appears as open on the careers page.`,
          }
    )
    if (result.ok) setReloadKey((key) => key + 1)
  }

  const handlePostSubmit = async (event) => {
    event.preventDefault()
    const result = await runAction(() => api.createJob(payloadFromForm(postForm)), {
      title: 'Job posted',
      text: 'The role is now visible on the careers page.',
    })
    if (!result.ok) return
    closePost()
    setReloadKey((key) => key + 1)
  }

  const handleEditSubmit = async (event) => {
    event.preventDefault()
    if (!editingJob) return
    const result = await runAction(
      () => api.updateJob(editingJob._id, payloadFromForm(editForm)),
      { title: 'Job updated', text: 'The job details were saved.' }
    )
    if (!result.ok) return
    closeEdit()
    setReloadKey((key) => key + 1)
  }

  const openCount = jobList.filter((job) => job.status === 'open').length
  const closedCount = jobList.length - openCount

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">Jobs</h1>
          <p className="text-sm text-(--muted) mt-1">
            {openCount} open · {closedCount} closed
          </p>
        </div>
        {canEditJobs ? (
          <button
            type="button"
            onClick={openPost}
            className="inline-flex items-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors"
          >
            <IoIosAdd aria-hidden="true" /> Post job
          </button>
        ) : (
          <p className="text-sm text-(--muted)">Only Sudo and RST Admin can post or edit jobs.</p>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mb-6 px-4 py-3 rounded-(--radius-md) bg-(--danger-bg) text-sm text-(--danger)">
          {actionError}
        </p>
      )}
      {loadState === 'error' && (
        <div className="mb-6 flex flex-wrap items-center gap-4" role="alert">
          <p className="text-sm text-(--danger)">
            We could not load jobs. {loadError} Please try again.
          </p>
          <button
            type="button"
            className="min-h-11 px-4 rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase text-(--brand)"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Retry
          </button>
        </div>
      )}

      <div className="bg-white border border-(--border) rounded-(--radius-md)">
        <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_0.7fr_0.8fr_auto] gap-4 px-5 py-3 border-b border-(--border) text-xs font-bold uppercase text-(--muted)">
          <span>Job title</span>
          <span>Department</span>
          <span>Location</span>
          <span className="text-center">Status</span>
          <span className="text-right">Applicants</span>
          <span className="text-right">Actions</span>
        </div>

        {loadState === 'loading' ? (
          <SkeletonList rows={5} avatar={false} label="Loading jobs…" />
        ) : loadState === 'ready' && jobList.length === 0 ? (
          <p className="px-5 py-8 text-sm text-(--muted)">
            No jobs yet. Use “Post job” to add the first one.
          </p>
        ) : (
          <ul>
            {jobList.map((job) => (
              <li
                key={job._id}
                className="md:grid md:grid-cols-[2fr_1fr_1fr_0.7fr_0.8fr_auto] md:items-center md:gap-4 px-5 py-4 md:py-3.5 border-b border-(--border) last:border-b-0"
              >
                <div className="md:contents">
                  <div className="mb-2 md:mb-0">
                    <p className="font-bold text-(--ink)">{job.title}</p>
                    <p className="text-xs text-(--muted) mt-0.5">
                      {job.type} · Posted {formatDate(job.createdAt)}
                    </p>
                  </div>
                  <p className="text-sm text-(--ink) md:truncate">{job.department || '—'}</p>
                  <p className="text-sm text-(--muted) md:truncate">{job.location || '—'}</p>
                  <div className="mt-2 md:mt-0 md:text-center">
                    <span className={`status ${job.status === 'open' ? 'status--success' : ''}`}>
                      {job.status === 'open' ? 'Open' : 'Closed'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedJobId((current) => (current === job._id ? null : job._id))
                    }
                    aria-expanded={expandedJobId === job._id}
                    aria-controls={`job-applicants-${job._id}`}
                    className="inline-flex items-center justify-end gap-1 min-h-11 mt-1 md:mt-0 px-2 rounded-(--radius-sm) text-sm font-bold text-(--brand) hover:bg-(--info-bg) tabular-nums"
                  >
                    <span className="md:hidden font-normal text-(--muted)">Applicants: </span>
                    {job.applicantCount ?? 0}
                    <IoIosArrowDown
                      size={16}
                      aria-hidden="true"
                      className={expandedJobId === job._id ? 'rotate-180' : ''}
                    />
                  </button>
                  <div className="flex md:justify-end gap-1 mt-3 md:mt-0">
                    {canEditJobs && rowActions.map((a) => (
                      <button
                        key={a.label}
                        type="button"
                        title={a.label}
                        aria-label={`${a.label} ${job.title}`}
                        disabled={busy || (a.label === 'Close' && job.status === 'closed')}
                        onClick={(event) => {
                          if (a.label === 'Edit') openEdit(job, event)
                          if (a.label === 'Close') confirmAction(job, 'close')
                          if (a.label === 'Delete') confirmAction(job, 'delete')
                        }}
                        className={`inline-flex items-center justify-center w-11 h-11 rounded-(--radius-sm) transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${a.className}`}
                      >
                        <a.icon size={20} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
                <div
                  id={`job-applicants-${job._id}`}
                  hidden={expandedJobId !== job._id}
                  className="md:col-span-full mt-2 pt-(--space-16) border-t border-(--border)"
                >
                  {expandedJobId === job._id && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-(--space-8) mb-(--space-12)">
                        <h3 className="text-xs font-bold uppercase text-(--muted)">
                          Applicants for {job.title}
                        </h3>
                        <Link
                          to="/admin/applications"
                          className="inline-flex items-center min-h-11 text-xs font-bold uppercase text-(--brand) hover:text-(--brand-deep)"
                        >
                          All applications
                        </Link>
                      </div>
                      {applicantState === 'loading' ? (
                        <SkeletonList rows={2} label="Loading applicants…" />
                      ) : applicantState === 'error' ? (
                        <div role="alert" className="flex flex-wrap items-center gap-(--space-16)">
                          <p className="text-sm text-(--danger)">
                            We could not load applicants. {applicantError}
                          </p>
                          <button
                            type="button"
                            onClick={() => setApplicantReloadKey((key) => key + 1)}
                            className="min-h-11 px-4 rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase text-(--brand) hover:bg-(--info-bg)"
                          >
                            Retry
                          </button>
                        </div>
                      ) : applicantList.length === 0 ? (
                        <p className="text-sm text-(--muted)">
                          No one has applied for this job yet.
                        </p>
                      ) : (
                        <ul className="grid gap-(--space-8) sm:grid-cols-2">
                          {applicantList.map((application) => (
                            <li key={application._id}>
                              <Link
                                to={`/admin/applications/${application._id}`}
                                className="flex flex-wrap md:flex-nowrap items-center gap-(--space-8) min-h-11 px-(--space-12) py-(--space-8) rounded-(--radius-sm) border border-(--border) hover:bg-(--surface-muted) focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
                              >
                                <span
                                  aria-hidden="true"
                                  className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-xs font-extrabold text-(--info)"
                                >
                                  {initialsOf(nameOf(application))}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block font-bold text-(--ink) truncate">
                                    {nameOf(application) || 'Applicant'}
                                  </span>
                                  <span className="block text-xs text-(--muted) truncate">
                                    {application.email || 'No email on file'}
                                  </span>
                                </span>
                                <span className={`status ${badgeForStatus(application.status)}`}>
                                  {application.status}
                                </span>
                                <span className="text-xs text-(--muted) whitespace-nowrap">
                                  {formatDate(application.createdAt)}
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dialog
        ref={editDialogRef}
        className="admin-modal"
        aria-labelledby="edit-job-title"
        onClose={() => editTriggerRef.current?.focus()}
      >
        <div className="admin-modal__head">
          <h2 id="edit-job-title">Edit: {editingJob?.title ?? 'job'}</h2>
          <button type="button" className="admin-modal__close" onClick={closeEdit} aria-label="Close edit job dialog">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <p className="admin-modal__intro">Update the job details and save your changes.</p>
        <form className="admin-modal__form admin-modal__form--two-col" onSubmit={handleEditSubmit}>
          <JobFormFields formId="edit" values={editForm} onChange={updateField(setEditForm)} />
          <div className="admin-modal__actions admin-modal__field--full">
            <button type="button" className="admin-modal__btn admin-modal__btn--ghost" onClick={closeEdit}>
              Cancel
            </button>
            <button type="submit" className="admin-modal__btn" disabled={busy}>
              {busy ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </dialog>

      <dialog
        ref={postDialogRef}
        className="admin-modal"
        aria-labelledby="post-job-title"
        onClose={() => postTriggerRef.current?.focus()}
      >
        <div className="admin-modal__head">
          <h2 id="post-job-title">Post a job</h2>
          <button type="button" className="admin-modal__close" onClick={closePost} aria-label="Close post job dialog">
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <p className="admin-modal__intro">Add a role to the public careers page.</p>
        <form className="admin-modal__form admin-modal__form--two-col" onSubmit={handlePostSubmit}>
          <JobFormFields formId="post" values={postForm} onChange={updateField(setPostForm)} />
          <div className="admin-modal__actions admin-modal__field--full">
            <button type="button" className="admin-modal__btn admin-modal__btn--ghost" onClick={closePost}>
              Cancel
            </button>
            <button type="submit" className="admin-modal__btn" disabled={busy}>
              {busy ? 'Posting…' : 'Post job'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
