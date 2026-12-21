import { useRef,useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { IoIosAlert, IoIosFlag, IoIosOpen, IoIosTime } from 'react-icons/io'
import { api } from '../api.js'
import './User.css'
import './Exam.css'

/* Server-backed exam. Questions and grading come from the API; correct answers
   are never sent to the browser. */

const EXPECTED_QUESTIONS = 50
const MAX_ATTEMPTS = 2

const FALLBACK_STEPS = [
  { key: 'general', label: 'General', status: 'locked' },
  { key: 'iq', label: 'IQ', status: 'locked' },
  { key: 'role', label: 'Role-based', status: 'locked' },
]

const START_LABELS = {
  general: 'Start General exam',
  iq: 'Start IQ exam',
  role: 'Start Role-based exam',
}

const formatTime = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat('en-PH', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(value))
    : '—'

const normalizeAnswers = (value, length) =>
  Array.from({ length }, (_, index) =>
    Number.isInteger(value?.[index]) ? value[index] : -1
  )

const secondsUntil = (value) =>
  Math.max(0, Math.ceil((new Date(value).getTime() - Date.now()) / 1000))

const credentialsTo = (id) => `/user/${id ?? '1'}/credentials`

const stepStatusLabel = (step, waitingForRoleApproval) => {
  if (step.key === 'role' && waitingForRoleApproval) return 'Waiting for HR approval'
  switch (step.status) {
    case 'passed': return 'Completed'
    case 'in_progress': return 'In progress'
    case 'ready': return 'Ready'
    case 'failed': return step.secondChanceGranted ? 'Second chance ready' : 'Submitted (failed)'
    case 'submitted': return 'Submitted'
    default: return 'Locked'
  }
}

const PageHeader = ({ title, subtitle, badge, badgeTone = 'info' }) => (
  <header className="exam-header">
    <div>
      <p className="user-eyebrow">My account</p>
      <h1 className="user-title">{title}</h1>
      {subtitle && <p className="user-subtitle">{subtitle}</p>}
    </div>
    {badge && <span className={`status status--${badgeTone}`}>{badge}</span>}
  </header>
)

export const Exam = () => {
  const { id } = useParams()
  const homeTo = `/user/${id ?? '1'}/index`
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [application, setApplication] = useState(null)
  const [exam, setExam] = useState(null)
  const [phase, setPhase] = useState('intro')
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState([])
  const [flagged, setFlagged] = useState([])
  const [current, setCurrent] = useState(0)
  const [expiresAt, setExpiresAt] = useState(null)
  const [timeLeft, setTimeLeft] = useState(0)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const saveQueue = useRef(Promise.resolve())
  const [message, setMessage] = useState('')

  const applyStarted = (data) => {
    setQuestions(data.questions)
    setAnswers(normalizeAnswers(data.answers, data.questions.length))
    setFlagged([])
    setCurrent(0)
    setExpiresAt(data.expiresAt)
    setTimeLeft(secondsUntil(data.expiresAt))
    setMessage('')
  }

  const submitAnswers = async (values, automatic = false) => {
    if (!application || busy) return
    if (!automatic && values.filter((value) => value >= 0).length < questions.length) {
      setMessage(`Answer all ${questions.length} questions before submitting. Unanswered items count as wrong.`)
      return
    }

    setBusy(true)
    setMessage(automatic ? 'Time is up. Submitting your answers…' : '')
    try {
      const submitted = await api.submitExam(application._id, values)
      setResult(submitted)
      const refreshed = await api.getMyExam(application._id)
      setExam(refreshed)
      setPhase('result')
      setMessage('')
    } catch (requestError) {
      setMessage(requestError.message)
    } finally {
      setBusy(false)
    }
  }

    useEffect(() => {
    let active = true
    const load = async () => {
      setLoadState('loading')
      setLoadError('')
      try {
        const applications = await api.myApplications()
        if (!active) return
        const currentApplication =
          applications.find((item) => String(item.user) === String(id)) || applications[0] || null
        setApplication(currentApplication)
        if (!currentApplication) {
          setExam(null)
          setLoadState('ready')
          return
        }

        const state = await api.getMyExam(currentApplication._id)
        if (!active) return
        setExam(state)
        const activeStep =
          state.steps?.find((step) => step.status === 'in_progress') ||
          state.steps?.find((step) => step.status === 'ready')

        if (activeStep?.activeAttempt) {
          const started = await api.startExam(currentApplication._id, activeStep.key)
          if (!active) return
          applyStarted(started)
          setPhase('taking')
        } else {
          const hasReadyStep = state.steps?.some(
            (step) => step.status === 'ready' && step.attemptsUsed < MAX_ATTEMPTS
          )
          const latest = [...(state.steps || [])]
            .reverse()
            .find((step) => step.latestSubmission)

          if (!hasReadyStep && latest) {
            setResult(latest.latestSubmission)
            setPhase('result')
          } else {
            setPhase('intro')
          }
        }
        setLoadState('ready')
      } catch (requestError) {
        if (active) {
          setLoadError(requestError.message)
          setLoadState('error')
        }
      }
    }
    load()
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    if (phase !== 'taking' || !expiresAt) return undefined
    const tick = () => setTimeLeft(secondsUntil(expiresAt))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [phase, expiresAt])

  useEffect(() => {
    if (phase === 'taking' && timeLeft === 0 && !busy) submitAnswers(answers, true)
  }, [phase, timeLeft, busy, answers])

  const beginExam = async (requestedStep) => {
    if (!application) return
    setBusy(true)
    setMessage('')
    try {
      const started = await api.startExam(application._id, requestedStep || exam?.currentStep)
      applyStarted(started)
      setPhase('taking')
    } catch (requestError) {
      setMessage(requestError.message)
    } finally {
      setBusy(false)
    }
  }

 const chooseOption = (optionIndex) => {
  const index = current
  setAnswers((previous) => {
    const next = [...previous]
    next[index] = optionIndex
    return next
  })

  // Save one at a time so an older choice cannot overwrite a newer one.
  saveQueue.current = saveQueue.current
    .then(() => api.saveAnswer(application._id, index, optionIndex))
    .then(() => setMessage(''))
    .catch((error) => setMessage(`Answer not saved: ${error.message}`))
}

  const toggleFlag = () =>
    setFlagged((previous) =>
      previous.includes(current)
        ? previous.filter((item) => item !== current)
        : [...previous, current],
    )

  /* ---------- Loading / error ---------- */

  if (loadState === 'loading') {
    return (
      <div className="user-page exam-page">
        <PageHeader title="Exam" />
        <section className="user-panel" role="status">
          <p className="user-subtitle">Loading your exam status…</p>
        </section>
      </div>
    )
  }

  if (loadState === 'error') {
    return (
      <div className="user-page exam-page">
        <PageHeader title="Exam" />
        <section className="user-panel" role="alert">
          <h2 className="exam-heading">We could not load your exam</h2>
          <p className="exam-text">{loadError} Go back to your dashboard and try again.</p>
          <div className="exam-actions">
            <Link to={homeTo} className="user-btn">Back to dashboard</Link>
          </div>
        </section>
      </div>
    )
  }

  /* ---------- Derived state ---------- */

  const steps = exam?.steps || []
  const currentStep =
    steps.find((step) => step.key === exam?.currentStep) ||
    steps.find((step) => ['ready', 'in_progress'].includes(step.status)) ||
    null
  const questionCount = currentStep?.questionCount || EXPECTED_QUESTIONS
  const durationMinutes = currentStep?.durationMinutes || 60
  const attemptsUsed = currentStep?.attemptsUsed || 0
  const canTakeExam =
    Boolean(exam?.credentialsApproved) &&
    ['ready', 'in_progress'].includes(currentStep?.status) &&
    !currentStep?.activeAttempt &&
    attemptsUsed < MAX_ATTEMPTS
  const awaitingReview =
    Boolean(currentStep?.latestSubmission) && !currentStep?.secondChanceGranted && !canTakeExam
  const canUseSecondChance =
    Boolean(currentStep?.secondChanceGranted) && attemptsUsed < MAX_ATTEMPTS
  const waitingForRoleApproval = Boolean(exam?.awaitingRoleApproval)

  /* ---------- Intro ---------- */

  if (phase === 'intro') {
    const secondChance = Boolean(exam?.secondChanceGranted)
    const locked = !exam?.credentialsApproved
    const waitingForExam =
      !locked &&
      !secondChance &&
      !exam?.latestResult &&
      !['ready', 'in_progress'].includes(exam?.examStatus)
    const gated = locked || waitingForExam

    const startableStage1 = (steps || []).filter((step) =>
      (step.key === 'general' || step.key === 'iq') &&
      ['ready', 'in_progress'].includes(step.status) &&
      step.attemptsUsed < MAX_ATTEMPTS &&
      !(step.latestSubmission && !step.secondChanceGranted)
    )
    const resumable = (steps || []).find((step) => step.activeAttempt) || null
    const roleStep = (steps || []).find((step) => step.key === 'role')
    const roleStartable = Boolean(
      roleStep &&
      ['ready', 'in_progress'].includes(roleStep.status) &&
      !roleStep.activeAttempt &&
      (roleStep.attemptsUsed || 0) < MAX_ATTEMPTS &&
      !(roleStep.latestSubmission && !roleStep.secondChanceGranted)
    )
    const roleInProgress = Boolean(roleStep?.activeAttempt)
    const stage1Done = ['submitted', 'passed', 'failed'].includes((steps.find((s) => s.key === 'general') || {}).status) &&
      ['submitted', 'passed', 'failed'].includes((steps.find((s) => s.key === 'iq') || {}).status)
    // Prefer Role when Stage 2 is unlocked and Stage 1 is already complete.
    const showRoleAction = !resumable && (roleInProgress || (roleStartable && stage1Done))
    const showStage1Actions = !resumable && !roleInProgress && !showRoleAction && startableStage1.length > 0

    const subtitle = locked
      ? 'Your exam opens after HR approves your credentials and allows you to take it.'
      : waitingForExam
        ? 'Your credentials are approved. HR will allow the exam next.'
        : 'General and IQ are available in either order. HR reviews both before the Role-based exam. Scores are for HR review only.'

    const accessTitle = secondChance
      ? 'Your second chance is ready'
      : locked
        ? 'Waiting for credential approval'
        : waitingForExam
          ? 'Waiting for HR to allow your exam'
          : 'Your exam is ready'

    const accessText = locked
      ? 'Complete your credentials and wait for HR to approve them. We will email you when they are approved.'
      : waitingForExam
        ? 'HR approved your credentials. You can take the exam as soon as HR allows it. We will email you when it opens.'
        : 'HR approved your credentials and allowed your exam. The 1-hour timer starts when you begin.'

    const headerBadge = secondChance
      ? 'Second chance'
      : locked
        ? 'Locked'
        : waitingForExam
          ? 'Credentials approved'
          : 'Ready'

    const actionHint = locked
      ? 'No action is needed until HR approves your details.'
      : waitingForExam
        ? 'No action is needed until HR allows the exam.'
        : awaitingReview
          ? 'Your latest exam is with HR for review.'
          : 'The timer starts only when you press the button.'

    return (
      <div className="user-page exam-page">
        <PageHeader
          title="Exam"
          subtitle={subtitle}
          badge={headerBadge}
          badgeTone={gated ? 'warning' : 'info'}
        />

        <section className="user-panel" aria-labelledby="exam-access-heading">
          <div className="exam-access">
            <span className={`exam-access__icon ${gated ? 'is-warning' : ''}`}>
              {gated
                ? <IoIosAlert size={24} aria-hidden="true" />
                : <IoIosOpen size={24} aria-hidden="true" />}
            </span>
            <div className="exam-access__text">
              <h2 id="exam-access-heading" className="exam-heading">{accessTitle}</h2>
              <p className="exam-text">{accessText}</p>
            </div>
            <span className={`status ${gated ? 'status--warning' : 'status--success'}`}>
              {gated ? 'Locked' : 'Unlocked'}
            </span>
          </div>

          {!application && (
            <p className="user-hint">
              You have not applied for a role yet. Choose a role first, then come back here.
            </p>
          )}

          <ol className="exam-stepper" aria-label="Exam sequence">
            {(steps.length ? steps : FALLBACK_STEPS).map((step, index) => {
              const tone =
                step.key === 'role' && waitingForRoleApproval ? 'waiting' : step.status
              return (
                <li key={step.key} className={`exam-stepper__step is-${tone}`}>
                  <span className="exam-stepper__number">{index + 1}</span>
                  <div className="exam-stepper__body">
                    <span className="exam-stepper__label">{step.label}</span>
                    <span className="exam-stepper__status">
                      {stepStatusLabel(step, waitingForRoleApproval)}
                    </span>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        <section className="user-panel" aria-labelledby="exam-rules-heading">
          <h2 id="exam-rules-heading" className="exam-heading">Before you begin</h2>
          <ul className="exam-rules">
            <li><strong>{questionCount}</strong><span>multiple-choice questions</span></li>
            <li><strong>{durationMinutes} min</strong><span>time limit</span></li>
            <li><strong>{resumable?.label || (startableStage1.length > 1 ? 'General or IQ' : currentStep?.label || 'Current exam')}</strong><span>next step</span></li>
          </ul>
          <p className="exam-text">
            General and IQ can be taken in either order (one at a time). Flag questions to review before submitting. Your answers are saved on the server and HR reviews them after you submit.
          </p>
          {message && <p className="exam-message" role="status">{message}</p>}

          <div className="exam-intro__actions">
            {resumable ? (
              <button type="button" className="user-btn" onClick={() => beginExam(resumable.key)} disabled={busy}>
                {busy ? 'Opening exam...' : `Resume ${resumable.label} exam`}
              </button>
            ) : showRoleAction ? (
              <button type="button" className="user-btn" onClick={() => beginExam('role')} disabled={busy}>
                {busy ? 'Opening exam...' : (roleInProgress ? 'Resume Role-based exam' : (roleStep?.secondChanceGranted ? 'Use second chance (Role-based)' : START_LABELS.role))}
              </button>
            ) : showStage1Actions ? (
              <div className="exam-actions">
                {startableStage1.map((step) => (
                  <button key={step.key} type="button" className="user-btn" onClick={() => beginExam(step.key)} disabled={busy}>
                    {busy ? 'Opening exam...' : (step.secondChanceGranted ? `Use second chance (${step.label})` : (START_LABELS[step.key] || `Start ${step.label} exam`))}
                  </button>
                ))}
              </div>
            ) : waitingForRoleApproval ? (
              <p className="exam-next-action" role="status">
                <strong>Waiting for HR review</strong>
                <span>
                  HR will review your General and IQ results. The Role-based exam unlocks only if HR approves it.
                </span>
              </p>
            ) : (
              <Link to={credentialsTo(id)} className="user-btn user-btn--ghost">
                Review my credentials
              </Link>
            )}
            <p className="user-hint">{actionHint}</p>
          </div>
        </section>
      </div>
    )
  }

  /* ---------- Taking ---------- */

  if (phase === 'taking') {
    const question = questions[current]
    const isLast = current === questions.length - 1
    const answeredCount = answers.filter((value) => value >= 0).length
    const isFlagged = flagged.includes(current)

    return (
      <div className="user-page exam-page">
        <PageHeader
          title="Exam"
          subtitle="Answer all questions, then submit your result."
          badge="In progress"
          badgeTone="warning"
        />

        <section className="user-panel" aria-labelledby="exam-question-heading">
          <div className="exam-bar">
            <strong id="exam-question-heading" className="exam-bar__title">
              Question {current + 1} of {questions.length}
            </strong>
            <div
              className="exam-bar__progress"
              role="progressbar"
              aria-label="Exam progress"
              aria-valuenow={answeredCount}
              aria-valuemin={0}
              aria-valuemax={questions.length}
            >
              <span style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
            </div>
            <span className={`exam-timer ${timeLeft <= 60 ? 'is-low' : ''}`}>
              <IoIosTime size={16} aria-hidden="true" />
              {formatTime(timeLeft)}
            </span>
          </div>

          <fieldset className="exam-question">
            <legend>{question?.prompt}</legend>
            <div className="exam-options">
              {(question?.options || []).map((option, index) => (
                <label key={`${question.id}-${index}`} className="exam-option">
                  <input
                    type="radio"
                    name={`question-${current}`}
                    checked={answers[current] === index}
                    onChange={() => chooseOption(index)}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="exam-actions">
            <div className="exam-actions__group">
              <button
                type="button"
                className="user-btn user-btn--ghost"
                onClick={() => setCurrent((value) => Math.max(0, value - 1))}
                disabled={current === 0}
              >
                Previous
              </button>
              {!isLast && (
                <button
                  type="button"
                  className="user-btn user-btn--ghost"
                  onClick={() => setCurrent((value) => value + 1)}
                >
                  Next
                </button>
              )}
              <button
                type="button"
                className="user-btn user-btn--ghost"
                onClick={toggleFlag}
                aria-pressed={isFlagged}
              >
                <IoIosFlag size={16} aria-hidden="true" />
                {isFlagged ? 'Unflag' : 'Flag for review'}
              </button>
            </div>
            <button
              type="button"
              className="user-btn"
              onClick={() => submitAnswers(answers)}
              disabled={busy}
            >
              {busy ? 'Submitting…' : 'Submit exam'}
            </button>
          </div>

          <nav className="exam-nav" aria-label="Question navigator">
            {questions.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Go to question ${index + 1}`}
                aria-current={index === current ? 'step' : undefined}
                onClick={() => setCurrent(index)}
                className={[
                  'exam-nav__btn',
                  answers[index] >= 0 && 'is-answered',
                  index === current && 'is-current',
                  flagged.includes(index) && 'is-flagged',
                ].filter(Boolean).join(' ')}
              >
                {index + 1}
              </button>
            ))}
          </nav>

          {message && <p className="exam-message" role="status">{message}</p>}
          <p className="user-hint exam-progress-hint">
            {answeredCount} of {questions.length} answered
            {flagged.length > 0 ? ` · ${flagged.length} flagged` : ''}
          </p>
        </section>
      </div>
    )
  }

  /* ---------- Result ---------- */

  const nextMessage =
    result?.nextStepUnlocked && result?.nextStep === 'iq'
      ? result.passed
        ? 'General exam complete. Your IQ exam is ready.'
        : 'General exam submitted. Your IQ exam is ready next.'
      : result?.awaitingHrReview
        ? 'IQ exam submitted. HR will review your General and IQ results and decide if you can take the Role-based exam.'
        : canUseSecondChance
          ? 'HR has granted your second chance. You can take the exam one more time.'
          : 'HR will review your answers and decide the next step. A second chance is only offered after a failed attempt.'

  const nextLabel =
    result?.nextStep === 'iq'
      ? 'Take IQ exam'
      : result?.nextStep === 'role'
        ? 'Start Role-based exam'
        : 'Start next exam'

  return (
    <div className="user-page exam-page">
      <PageHeader
        title="Exam submitted"
        subtitle="Your answers are saved for HR review."
        badge="Submitted"
      />

      <section className="user-panel" aria-labelledby="exam-result-heading">
        <div className="exam-result">
          <div className="exam-result__text">
            <h2 id="exam-result-heading" className="exam-heading">
              Exam Submitted
            </h2>
            <p className="exam-text">
              Submitted {formatDate(result?.submittedAt)}. Your score is not shown.
            </p>
          </div>
        </div>
        {result?.late && (
          <p className="exam-note">This attempt was submitted after the time limit.</p>
        )}
      </section>

      <section className="user-panel" aria-labelledby="exam-next-heading">
        <h2 id="exam-next-heading" className="exam-heading">What happens next</h2>
        <p className="exam-text">{nextMessage}</p>
        {message && <p className="exam-message" role="status">{message}</p>}
        <div className="exam-actions">
          <Link to={homeTo} className="user-btn user-btn--ghost">
            Back to dashboard
          </Link>
          <div className="exam-actions__group">
            {result?.nextStepUnlocked && (
              <button
                type="button"
                className="user-btn"
                onClick={() => beginExam(result.nextStep)}
                disabled={busy}
              >
                {busy ? 'Opening exam…' : nextLabel}
              </button>
            )}
            {canUseSecondChance && (
              <button
                type="button"
                className="user-btn"
                onClick={() => beginExam(currentStep?.key)}
                disabled={busy}
              >
                {busy ? 'Opening exam…' : `Use second chance (${currentStep?.label || 'exam'})`}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}