import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  LuArrowUpRight,
  LuBookOpen,
  LuCircleAlert,
  LuCircleCheck,
  LuClipboardCheck,
  LuClock,
  LuRefreshCw,
  LuSearch,
  LuX,
} from 'react-icons/lu'
import { api } from '../../api.js'
import { SkeletonList } from '../../components/SkeletonList.jsx'
import { notify } from '../../utils/notify.js'
import '../admin-modal.css'
import './AdminExams.css'

const resultOptions = ['All', 'In progress', 'Passed', 'Not passed', 'Retake granted']

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'Asia/Manila',
      }).format(new Date(value))
    : '—'

const formatDateTime = (value) =>
  value
    ? new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'Asia/Manila',
      }).format(new Date(value))
    : '—'

const minutesBetween = (start, end) => {
  if (!start || !end) return '—'
  const minutes = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60_000)
  return `${Math.max(0, minutes)} min`
}

const outcomeOf = (item) => {
  if (!item?.submittedAt) return 'In progress'
  if (item.passed) return 'Passed'
  if (item.secondChanceGranted) return 'Retake granted'
  return 'Not passed'
}

const outcomeClass = (outcome) =>
  ({
    'In progress': 'status--info',
    Passed: 'status--success',
    'Not passed': 'status--danger',
    'Retake granted': 'status--warning',
  })[outcome] || ''

const initialsOf = (name) =>
  String(name)
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

const chosenLabel = (question) =>
  question?.selected >= 0 ? question.options[question.selected] : 'No answer'

const answerStats = (detail) => {
  const questions = detail?.questions || []
  return {
    correct: questions.filter((question) => question.selected >= 0 && question.selected === question.answer).length,
    wrong: questions.filter((question) => question.selected >= 0 && question.selected !== question.answer).length,
    blank: questions.filter((question) => question.selected < 0).length,
  }
}

const reviewButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 px-(--space-14) rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase tracking-wide text-(--brand) hover:bg-(--info-bg)'

const primaryButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 px-(--space-16) rounded-(--radius-pill) bg-(--brand) text-(--on-brand) text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) disabled:opacity-50 disabled:cursor-not-allowed'

/** Native <dialog>: Esc closes, focus stays inside and returns to the trigger. */
const useAnswerDialog = () => {
  const dialogRef = useRef(null)
  const triggerRef = useRef(null)

  const open = (event) => {
    triggerRef.current = event?.currentTarget || null
    if (!dialogRef.current?.open) dialogRef.current?.showModal()
  }
  const close = () => dialogRef.current?.close()
  const onClose = () => {
    if (triggerRef.current && document.contains(triggerRef.current)) triggerRef.current.focus()
  }

  return { dialogRef, open, close, onClose }
}

/** HR-wide exam attempts. The selected attempt gets a full-width detail card;
    the answer sheet opens on demand in a dialog. */
export const AdminExams = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const attemptParam = searchParams.get('attempt')
  const answerDialog = useAnswerDialog()
  const [items, setItems] = useState([])
  const [settings, setSettings] = useState(null)
  const [counts, setCounts] = useState({ total: 0, inProgress: 0, needsReview: 0, passed: 0 })
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [resultFilter, setResultFilter] = useState('All')
  const [selectedId, setSelectedId] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailState, setDetailState] = useState('empty')
  const [detailError, setDetailError] = useState('')
  const [detailMessage, setDetailMessage] = useState('')
  const [detailBusy, setDetailBusy] = useState(false)
  const [detailReloadKey, setDetailReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoadState('loading')
    setLoadError('')

    api
      .listExamAttempts()
      .then((data) => {
        if (!active) return
        setItems(data.items)
        setSettings(data.settings)
        setCounts(data.counts)
        setLoadState('ready')
      })
      .catch((requestError) => {
        if (!active) return
        setLoadError(requestError.message)
        setLoadState('error')
      })

    return () => {
      active = false
    }
  }, [reloadKey])

  // The URL owns the selected attempt so notification and profile links can
  // land here with ?attempt=<id> and show the result immediately.
  useEffect(() => {
    let active = true

    if (!attemptParam) {
      setSelectedId(null)
      setDetail(null)
      setDetailState('empty')
      setDetailError('')
      setDetailMessage('')
      return () => {
        active = false
      }
    }

    setSelectedId(attemptParam)
    setDetail(null)
    setDetailState('loading')
    setDetailError('')
    setDetailMessage('')

    api
      .getExamReview(attemptParam)
      .then((review) => {
        if (!active) return
        setDetail(review)
        setDetailState('ready')
      })
      .catch((requestError) => {
        if (!active) return
        setDetailError(requestError.message)
        setDetailState('error')
      })

    return () => {
      active = false
    }
  }, [attemptParam, detailReloadKey])

  useEffect(() => {
    if (!attemptParam && answerDialog.dialogRef.current?.open) answerDialog.close()
  }, [attemptParam])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => {
      const matchesQuery =
        !needle || `${item.applicant} ${item.position}`.toLowerCase().includes(needle)
      const matchesResult = resultFilter === 'All' || outcomeOf(item) === resultFilter
      return matchesQuery && matchesResult
    })
  }, [items, query, resultFilter])

  const summary = [
    { label: 'Attempts', value: counts.total, hint: 'Started or submitted' },
    { label: 'In progress', value: counts.inProgress, hint: 'Timer running or paused' },
    { label: 'Needs review', value: counts.needsReview, hint: 'Submitted, not yet reviewed' },
    { label: 'Passed', value: counts.passed, hint: 'Passing score reached' },
  ]

  const openAttempt = (attemptId) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set('attempt', attemptId)
        return next
      },
      { replace: true }
    )
  }

  const closeDetail = () => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('attempt')
        return next
      },
      { replace: true }
    )
  }

  const retryDetail = () => setDetailReloadKey((key) => key + 1)

  const clearFilters = () => {
    setQuery('')
    setResultFilter('All')
  }

  const grantRetake = async () => {
    if (!detail?.canGrantRetake) return
    setDetailBusy(true)
    setDetailMessage('')
    try {
      const data = await api.grantExamRetake(detail.id)
      const updated = await api.getExamReview(detail.id)
      setDetail(updated)
      setReloadKey((key) => key + 1)
      setDetailMessage(data.message)
      notify('success', 'Second chance granted', data.message)
    } catch (requestError) {
      setDetailMessage(requestError.message)
      notify('error', 'Could not grant a second chance', requestError.message)
    } finally {
      setDetailBusy(false)
    }
  }

  const stats = answerStats(detail)
  const percent = detail?.total ? Math.round((detail.score / detail.total) * 100) : 0

  return (
    <div className="exam-page mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">Exams</h1>
        <p className="text-sm text-(--muted) mt-1 max-w-[70ch]">
          Review every attempt, score and answer sheet. Correct answers stay on the server until you
          open a review.
        </p>
        {settings && (
          <div className="exam-page__settings" aria-label="Exam settings">
            <span>Version {settings.version}</span>
            <span>{settings.passingPercent}% to pass</span>
            <span>{settings.durationMinutes}-minute time limit</span>
          </div>
        )}
      </div>

      <section aria-label="Exam summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-(--space-16) mb-(--space-24)">
        {summary.map((item) => (
          <div key={item.label} className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16)">
            <p className="text-3xl font-extrabold text-(--ink) leading-none">{item.value}</p>
            <p className="text-xs font-bold uppercase text-(--muted) mt-(--space-8)">{item.label}</p>
            <p className="text-sm text-(--muted) mt-(--space-8)">{item.hint}</p>
          </div>
        ))}
      </section>

      {loadState === 'error' && (
        <div role="alert" className="mb-(--space-16) flex flex-wrap items-center gap-(--space-16)">
          <p className="text-sm text-(--danger)">We could not load exams. {loadError} Please try again.</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className={reviewButtonClass}
          >
            <LuRefreshCw aria-hidden="true" /> Retry
          </button>
        </div>
      )}

      {attemptParam && (
        <section aria-labelledby="exam-detail-heading" className="exam-detail-card">
          {detailState === 'loading' && <SkeletonList framed rows={5} label="Loading exam details…" />}

          {detailState === 'error' && (
            <div role="alert">
              <h2 id="exam-detail-heading" className="exam-detail-card__heading">Exam details</h2>
              <p className="mt-(--space-14) text-sm text-(--danger)">
                We could not load this exam. {detailError}
              </p>
              <div className="mt-(--space-16) flex flex-wrap gap-(--space-14)">
                <button type="button" className={reviewButtonClass} onClick={retryDetail}>
                  <LuRefreshCw aria-hidden="true" /> Retry
                </button>
                <button type="button" className={reviewButtonClass} onClick={closeDetail}>
                  Close details
                </button>
              </div>
            </div>
          )}

          {detailState === 'ready' && detail && (
            <>
              <div className="exam-detail-card__head">
                <div>
                  <p className="text-xs font-bold uppercase text-(--muted)">Selected result</p>
                  <h2 id="exam-detail-heading" className="exam-detail-card__heading">
                    {detail.applicant}
                  </h2>
                  <p className="text-sm text-(--muted)">{detail.position}</p>
                </div>
                <div className="flex flex-wrap items-center gap-(--space-14)">
                  <span className={`status ${outcomeClass(outcomeOf(detail))}`}>{outcomeOf(detail)}</span>
                  <button
                    type="button"
                    className={reviewButtonClass}
                    onClick={closeDetail}
                    aria-label="Clear selected exam result"
                  >
                    <LuX aria-hidden="true" /> Close
                  </button>
                </div>
              </div>

              <div className="exam-detail-card__body">
                <section aria-labelledby="exam-score-heading" className="exam-detail-card__section">
                  <h3 id="exam-score-heading" className="exam-detail-card__label">Score</h3>
                  <p className="exam-detail-card__percent">{percent}%</p>
                  <p className="text-sm font-bold text-(--ink)">
                    {detail.score} of {detail.total} correct
                  </p>
                  <p className="text-sm text-(--muted)">
                    Passing mark: {Math.ceil((detail.total * detail.passingPercent) / 100)} of{' '}
                    {detail.total} ({detail.passingPercent}%)
                  </p>
                  <div
                    className="exam-detail-card__meter"
                    role="img"
                    aria-label={`${percent}% of questions correct`}
                  >
                    <span style={{ width: `${percent}%` }} />
                  </div>
                  <p className="mt-(--space-14) text-sm text-(--muted)">
                    {stats.wrong} wrong · {stats.blank} unanswered
                  </p>
                  {detail.passed ? (
                    <LuCircleCheck size={28} className="text-(--success) mt-(--space-14)" aria-label="Passed" />
                  ) : (
                    <LuCircleAlert size={28} className="text-(--danger) mt-(--space-14)" aria-label="Not passed" />
                  )}
                </section>

                <section aria-labelledby="exam-facts-heading" className="exam-detail-card__section">
                  <h3 id="exam-facts-heading" className="exam-detail-card__label">Attempt details</h3>
                  <dl className="exam-facts">
                    <div>
                      <dt>Attempt</dt>
                      <dd>{detail.attempt} of 2</dd>
                    </div>
                    <div>
                      <dt>Started</dt>
                      <dd>{formatDateTime(detail.startedAt)}</dd>
                    </div>
                    <div>
                      <dt>Submitted</dt>
                      <dd>{formatDateTime(detail.submittedAt)}</dd>
                    </div>
                    <div>
                      <dt>Time used</dt>
                      <dd>
                        <LuClock size={16} aria-hidden="true" />
                        {minutesBetween(detail.startedAt, detail.submittedAt)}
                        {detail.late ? ' · after the time limit' : ''}
                      </dd>
                    </div>
                    <div>
                      <dt>Question set</dt>
                      <dd>{detail.setKey} · v{detail.setVersion}</dd>
                    </div>
                    <div>
                      <dt>Reviewed</dt>
                      <dd>
                        {detail.reviewedAt ? formatDate(detail.reviewedAt) : 'Needs review'}
                        {detail.reviewedByName ? ` · ${detail.reviewedByName}` : ''}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section aria-labelledby="exam-review-heading" className="exam-detail-card__section">
                  <h3 id="exam-review-heading" className="exam-detail-card__label">Review</h3>
                  <p className="text-sm text-(--muted)">
                    {detail.applicationStatus
                      ? `Application: ${detail.applicationStatus}`
                      : 'Application status unavailable.'}
                  </p>
                  {detail.secondChance && (
                    <p className="mt-(--space-8) text-sm text-(--muted)">
                      Second chance granted by {detail.secondChance.byName} on{' '}
                      {formatDate(detail.secondChance.at)}.
                    </p>
                  )}
                  {detail.reviewNote && (
                    <p className="mt-(--space-8) text-sm text-(--muted)">
                      Review note: {detail.reviewNote}
                    </p>
                  )}
                  {detailMessage && (
                    <p role="status" className="mt-(--space-8) text-sm text-(--muted)">
                      {detailMessage}
                    </p>
                  )}
                  <div className="mt-(--space-16) flex flex-wrap items-center gap-(--space-14)">
                    <button type="button" className={reviewButtonClass} onClick={answerDialog.open}>
                      <LuBookOpen aria-hidden="true" /> Answer sheet
                    </button>
                    <Link to={`/admin/applications/${detail.applicationId}`} className={reviewButtonClass}>
                      Open application <LuArrowUpRight aria-hidden="true" />
                    </Link>
                    {detail.canGrantRetake && (
                      <button
                        type="button"
                        className={primaryButtonClass}
                        onClick={grantRetake}
                        disabled={detailBusy}
                      >
                        <LuClipboardCheck size={16} aria-hidden="true" />
                        {detailBusy ? 'Granting…' : 'Grant second chance'}
                      </button>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}
        </section>
      )}

      <section aria-labelledby="exam-attempts-heading" className="exam-attempts">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-(--space-14) mb-(--space-14)">
          <h2 id="exam-attempts-heading" className="text-sm font-bold uppercase text-(--ink)">
            Attempts
          </h2>
          <div className="flex flex-col sm:flex-row gap-(--space-8)">
            <div className="relative">
              <LuSearch
                size={18}
                aria-hidden="true"
                className="absolute left-(--space-14) top-1/2 -translate-y-1/2 text-(--muted) pointer-events-none"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search applicant or role"
                aria-label="Search applicant or role"
                className="w-full min-h-11 pl-(--space-32) pr-(--space-14) text-sm border border-(--field-border) rounded-(--radius-sm) bg-(--surface) text-(--ink) outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
              />
            </div>
            <select
              aria-label="Filter by result"
              value={resultFilter}
              onChange={(event) => setResultFilter(event.target.value)}
              className="min-h-11 px-(--space-14) text-sm border border-(--field-border) rounded-(--radius-sm) bg-(--surface) text-(--ink) outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2"
            >
              {resultOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </div>
        </div>

        {loadState === 'loading' && <SkeletonList framed rows={4} label="Loading exam attempts…" />}

        {loadState === 'ready' && filtered.length === 0 && (
          <div className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-24)">
            <p className="text-sm text-(--ink)">
              {items.length
                ? 'No attempts match these filters.'
                : 'No exam attempts yet. Attempts appear here after an applicant starts or submits an exam.'}
            </p>
            {items.length > 0 && (
              <button type="button" onClick={clearFilters} className={`mt-(--space-14) ${reviewButtonClass}`}>
                Clear filters
              </button>
            )}
          </div>
        )}

        {loadState === 'ready' && filtered.length > 0 && (
          <div className="exam-admin-table-wrap">
            <table className="exam-admin-table">
              <thead>
                <tr>
                  <th scope="col" className="text-xs font-bold uppercase text-(--muted)">Applicant</th>
                  <th scope="col" className="text-xs font-bold uppercase text-(--muted)">Attempt</th>
                  <th scope="col" className="text-xs font-bold uppercase text-(--muted)">Score</th>
                  <th scope="col" className="text-xs font-bold uppercase text-(--muted)">Result</th>
                  <th scope="col" className="text-xs font-bold uppercase text-(--muted)">Submitted</th>
                  <th scope="col" className="text-xs font-bold uppercase text-(--muted)">Review</th>
                  <th scope="col" className="text-xs font-bold uppercase text-(--muted)">
                    <span className="sr-only">Open result</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const outcome = outcomeOf(item)
                  return (
                    <tr key={item.id} className={selectedId === item.id ? 'is-selected' : ''}>
                      <td data-label="Applicant">
                        <span className="flex items-center gap-(--space-14)">
                          <span
                            aria-hidden="true"
                            className="inline-flex items-center justify-center w-10 h-10 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-xs font-extrabold text-(--info)"
                          >
                            {initialsOf(item.applicant)}
                          </span>
                          <span className="min-w-0">
                            <span className="block font-bold text-(--ink)">{item.applicant}</span>
                            <span className="block text-sm text-(--muted)">{item.position}</span>
                          </span>
                        </span>
                      </td>
                      <td data-label="Attempt">{item.attempt} of 2</td>
                      <td data-label="Score">
                        {item.submittedAt
                          ? `${item.score}/${item.total} · ${Math.round((item.score / item.total) * 100)}%`
                          : '—'}
                      </td>
                      <td data-label="Result">
                        <span className={`status ${outcomeClass(outcome)}`}>{outcome}</span>
                      </td>
                      <td data-label="Submitted">{formatDateTime(item.submittedAt)}</td>
                      <td data-label="Review">
                        {!item.submittedAt
                          ? '—'
                          : item.reviewedAt
                            ? `Reviewed ${formatDate(item.reviewedAt)}`
                            : 'Needs review'}
                      </td>
                      <td data-label="Open">
                        <button
                          type="button"
                          className={reviewButtonClass}
                          onClick={() => openAttempt(item.id)}
                          aria-label={`Review exam attempt ${item.attempt} for ${item.applicant}`}
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detail?.questions?.length > 0 && (
        <dialog
          ref={answerDialog.dialogRef}
          className="admin-modal exam-answer-modal"
          aria-labelledby="answer-sheet-title"
          onClose={answerDialog.onClose}
        >
          <div className="admin-modal__head exam-answer-modal__head">
            <div>
              <h2 id="answer-sheet-title">Answer sheet · attempt {detail.attempt}</h2>
              <p className="admin-modal__intro">
                {detail.applicant} · {detail.position} · {detail.setKey} v{detail.setVersion}
              </p>
            </div>
            <button
              type="button"
              className="admin-modal__close"
              onClick={answerDialog.close}
              aria-label="Close answer sheet"
            >
              <LuX aria-hidden="true" />
            </button>
          </div>

          <div className="exam-answer-modal__summary">
            <span className={`status ${outcomeClass(outcomeOf(detail))}`}>{outcomeOf(detail)}</span>
            <p>
              <strong>{detail.score}/{detail.total}</strong> correct · {stats.wrong} wrong ·{' '}
              {stats.blank} unanswered
            </p>
            <p className="text-(--muted)">
              Submitted {formatDateTime(detail.submittedAt)}
              {detail.late ? ' · after the time limit' : ''}
            </p>
          </div>

          <ol className="exam-admin-answers exam-answer-modal__answers">
            {detail.questions.map((question, index) => {
              const correct = question.selected === question.answer
              return (
                <li key={question.id} className={`exam-admin-answer ${correct ? 'is-correct' : 'is-wrong'}`}>
                  <p className="exam-admin-answer__number">Question {index + 1}</p>
                  <p className="text-sm font-bold text-(--ink)">{question.prompt}</p>
                  <p className={`mt-(--space-8) text-sm ${correct ? 'text-(--success)' : 'text-(--danger)'}`}>
                    <strong>Applicant:</strong> {chosenLabel(question)}
                  </p>
                  <p className="mt-(--space-8) text-sm text-(--muted)">
                    <strong>Correct:</strong> {question.options[question.answer]}
                  </p>
                </li>
              )
            })}
          </ol>

          <div className="admin-modal__actions exam-answer-modal__actions">
            <button
              type="button"
              className="admin-modal__btn admin-modal__btn--ghost"
              onClick={answerDialog.close}
            >
              Close answer sheet
            </button>
          </div>
        </dialog>
      )}
    </div>
  )
}
