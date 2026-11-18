import React, { useEffect, useRef, useState } from 'react'
import {
  IoIosAdd,
  IoIosCreate,
  IoIosCloseCircle,
  IoIosTrash,
  IoIosCheckmarkCircle,
} from 'react-icons/io'
import '../admin-modal.css'

/* Sample data only — no API calls yet (design pass) */
const jobs = [
  {
    id: 1,
    title: 'Service Mechanic',
    department: 'Service',
    location: 'Gusa Highway branch',
    type: 'Full-time',
    status: 'Open',
    badge: 'status--success',
    applicants: 14,
    posted: 'Nov 3, 2026',
  },
  {
    id: 2,
    title: 'Sales Consultant',
    department: 'Sales',
    location: 'Cagayan de Oro City',
    type: 'Full-time',
    status: 'Open',
    badge: 'status--success',
    applicants: 9,
    posted: 'Nov 1, 2026',
  },
  {
    id: 3,
    title: 'Parts Clerk',
    department: 'Parts',
    location: 'Gusa Highway branch',
    type: 'Full-time',
    status: 'Open',
    badge: 'status--success',
    applicants: 0,
    posted: 'Oct 27, 2026',
  },
  {
    id: 4,
    title: 'Cashier',
    department: 'Admin',
    location: 'Cagayan de Oro City',
    type: 'Full-time',
    status: 'Closed',
    badge: '',
    applicants: 22,
    posted: 'Oct 15, 2026',
  },
  {
    id: 5,
    title: 'Loan Processor',
    department: 'Finance',
    location: 'Cagayan de Oro City',
    type: 'Contract',
    status: 'Closed',
    badge: '',
    applicants: 7,
    posted: 'Sep 30, 2026',
  },
]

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

const badgeFor = (status) => (status === 'Open' ? 'status--success' : '')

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
  const [jobList, setJobList] = useState(jobs)
  const [editingJob, setEditingJob] = useState(null)
  const [editForm, setEditForm] = useState(emptyJobForm)
  const [postForm, setPostForm] = useState(emptyJobForm)
  const [toast, setToast] = useState('')
  const editDialogRef = useRef(null)
  const postDialogRef = useRef(null)
  const editTriggerRef = useRef(null)
  const postTriggerRef = useRef(null)

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 5000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const openEdit = (job, event) => {
    setEditingJob(job)
    setEditForm({
      title: job.title,
      department: job.department,
      location: job.location,
      type: job.type,
      status: job.status,
      description: `Sample description for the ${job.title} role.`,
    })
    editTriggerRef.current = event.currentTarget
    editDialogRef.current?.showModal()
  }

  const closeEdit = () => editDialogRef.current?.close()

  const handleEditSubmit = (event) => {
    event.preventDefault()
    if (!editingJob) return
    setJobList((current) =>
      current.map((job) =>
        job.id === editingJob.id
          ? {
              ...job,
              ...editForm,
              badge: badgeFor(editForm.status),
            }
          : job,
      ),
    )
    setToast(`${editForm.title} updated in this preview only.`)
    closeEdit()
  }

  const openPost = (event) => {
    setPostForm({ ...emptyJobForm })
    postTriggerRef.current = event.currentTarget
    postDialogRef.current?.showModal()
  }

  const closePost = () => postDialogRef.current?.close()

  const handlePostSubmit = (event) => {
    event.preventDefault()
    const nextId = Math.max(0, ...jobList.map((job) => job.id)) + 1
    setJobList((current) => [
      {
        id: nextId,
        ...postForm,
        badge: badgeFor(postForm.status),
        applicants: 0,
        posted: 'Today',
      },
      ...current,
    ])
    setToast(`${postForm.title} added to this preview only — no job was posted.`)
    closePost()
  }

  const openCount = jobList.filter((job) => job.status === 'Open').length
  const closedCount = jobList.length - openCount

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
            Jobs
          </h1>
          <p className="text-sm text-(--muted) mt-1">
            {openCount} open · {closedCount} closed
          </p>
        </div>
        <button
          type="button"
          onClick={openPost}
          className="inline-flex items-center gap-2 min-h-11 px-4 rounded-(--radius-pill) bg-(--brand) text-white text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) transition-colors"
        >
          <IoIosAdd aria-hidden="true" /> Post job
        </button>
      </div>

      {toast && (
        <div
          role="status"
          className="flex items-center gap-2 mb-6 px-4 py-3 rounded-(--radius-md) bg-(--success-bg) text-sm text-(--success)"
        >
          <IoIosCheckmarkCircle size={18} aria-hidden="true" /> {toast}
        </div>
      )}

      {/* List card */}
      <div className="bg-white border border-(--border) rounded-(--radius-md)">
        {/* Table header row (desktop only) */}
        <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_0.7fr_0.8fr_auto] gap-4 px-5 py-3 border-b border-(--border) text-xs font-bold uppercase text-(--muted)">
          <span>Job title</span>
          <span>Department</span>
          <span>Location</span>
          <span className="text-center">Status</span>
          <span className="text-right">Applicants</span>
          <span className="text-right">Actions</span>
        </div>

        <ul>
          {jobList.map((job) => (
            <li
              key={job.id}
              className="md:grid md:grid-cols-[2fr_1fr_1fr_0.7fr_0.8fr_auto] md:items-center md:gap-4 px-5 py-4 md:py-3.5 border-b border-(--border) last:border-b-0"
            >
              {/* Mobile: stacked card layout */}
              <div className="md:contents">
                <div className="mb-2 md:mb-0">
                  <p className="font-bold text-(--ink)">{job.title}</p>
                  <p className="text-xs text-(--muted) mt-0.5">
                    {job.type} · Posted {job.posted}
                  </p>
                </div>
                <p className="text-sm text-(--ink) md:truncate">{job.department}</p>
                <p className="text-sm text-(--muted) md:truncate">{job.location}</p>
                <div className="mt-2 md:mt-0 md:text-center">
                  <span className={`status ${job.badge}`}>{job.status}</span>
                </div>
                <p className="text-sm text-(--ink) mt-1 md:mt-0 md:text-right tabular-nums">
                  <span className="md:hidden text-(--muted)">Applicants: </span>
                  {job.applicants}
                </p>
                <div className="flex md:justify-end gap-1 mt-3 md:mt-0">
                  {rowActions.map((a) => (
                    <button
                      key={a.label}
                      type="button"
                      title={a.label}
                      aria-label={`${a.label} ${job.title}`}
                      onClick={(event) => {
                        if (a.label === 'Edit') openEdit(job, event)
                      }}
                      className={`inline-flex items-center justify-center w-11 h-11 rounded-(--radius-sm) transition-colors ${a.className}`}
                    >
                      <a.icon size={20} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Edit job dialog — preview only, nothing is saved to a server */}
      <dialog
        ref={editDialogRef}
        className="admin-modal"
        aria-labelledby="edit-job-title"
        onClose={() => editTriggerRef.current?.focus()}
      >
        <div className="admin-modal__head">
          <h2 id="edit-job-title">Edit: {editingJob?.title ?? 'job'}</h2>
          <button
            type="button"
            className="admin-modal__close"
            onClick={closeEdit}
            aria-label="Close edit job dialog"
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <p className="admin-modal__intro">
          Update the sample job details below. Changes are a local preview only.
        </p>
        <form className="admin-modal__form admin-modal__form--two-col" onSubmit={handleEditSubmit}>
          <JobFormFields formId="edit" values={editForm} onChange={updateField(setEditForm)} />
          <p className="admin-modal__note admin-modal__field--full">
            Preview only — no changes are sent to the server.
          </p>
          <div className="admin-modal__actions admin-modal__field--full">
            <button
              type="button"
              className="admin-modal__btn admin-modal__btn--ghost"
              onClick={closeEdit}
            >
              Cancel
            </button>
            <button type="submit" className="admin-modal__btn">
              Save changes
            </button>
          </div>
        </form>
      </dialog>

      {/* Post job dialog — preview only, nothing is saved to a server */}
      <dialog
        ref={postDialogRef}
        className="admin-modal"
        aria-labelledby="post-job-title"
        onClose={() => postTriggerRef.current?.focus()}
      >
        <div className="admin-modal__head">
          <h2 id="post-job-title">Post a job</h2>
          <button
            type="button"
            className="admin-modal__close"
            onClick={closePost}
            aria-label="Close post job dialog"
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <p className="admin-modal__intro">
          Fill in the sample details to preview a new job in this list.
        </p>
        <form className="admin-modal__form admin-modal__form--two-col" onSubmit={handlePostSubmit}>
          <JobFormFields formId="post" values={postForm} onChange={updateField(setPostForm)} />
          <p className="admin-modal__note admin-modal__field--full">
            Preview only — no job is actually posted.
          </p>
          <div className="admin-modal__actions admin-modal__field--full">
            <button
              type="button"
              className="admin-modal__btn admin-modal__btn--ghost"
              onClick={closePost}
            >
              Cancel
            </button>
            <button type="submit" className="admin-modal__btn">
              Post job
            </button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
