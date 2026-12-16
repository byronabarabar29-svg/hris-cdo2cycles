import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  IoIosAlert,
  IoIosCheckmarkCircle,
  IoIosCloseCircle,
  IoIosFlag,
  IoIosOpen,
  IoIosTime,
} from 'react-icons/io'
import { api } from '../api.js'
import './User.css'
import './Exam.css'

/* Server-backed exam. Questions and grading come from the API; correct answers
   are never sent to the browser. */

const EXPECTED_QUESTIONS = 50
const MAX_ATTEMPTS = 2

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
        const currentStep = state.steps?.find((step) => step.status === 'in_progress') ||
          state.steps?.find((step) => step.status === 'ready')
        if (currentStep?.activeAttempt) {
          const started = await api.startExam(currentApplication._id, currentStep.key)
          if (!active) return
          applyStarted(started)
          setPhase('taking')
        } else if (state.steps?.some((step) => step.latestSubmission)) {
          const latest = [...state.steps].reverse().find((step) => step.latestSubmission)
          setResult(latest.latestSubmission)
          setPhase('result')
        } else {
          setPhase('intro')
        }
        setLoadState('ready')
      } catch (requestError) {
        if (active) setLoadError(requestError.message)
        if (active) setLoadState('error')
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

  const chooseOption = (optionIndex) =>
    setAnswers((previous) => {
      const next = [...previous]
      next[current] = optionIndex
      return next
    })

  const toggleFlag = () =>
    setFlagged((previous) =>
      previous.includes(current)
        ? previous.filter((item) => item !== current)
        : [...previous, current],
    )

  if (loadState === 'loading') {
    return (
      <div className="user-page exam-page">
        <header className="exam-header">
          <div>
            <p className="user-eyebrow">My account</p>
            <h1 className="user-title">Exam</h1>
          </div>
        </header>
        <section className="user-panel" role="status">
          <p className="user-subtitle">Loading your exam status…</p>
        </section>
      </div>
    )
  }

  if (loadState === 'error') {
    return (
      <div className="user-page exam-page">
        <header className="exam-header">
          <div>
            <p className="user-eyebrow">My account</p>
            <h1 className="user-title">Exam</h1>
          </div>
        </header>
        <section className="user-panel" role="alert">
          <h2 className="exam-section-heading">We could not load your exam</h2>
          <p className="user-subtitle">{loadError} Go back to your dashboard and try again.</p>
          <Link to={homeTo} className="user-btn">Back to dashboard</Link>
        </section>
      </div>
    )
  }

  const steps = exam?.steps || []
  const currentStep = steps.find((step) => step.key === exam?.currentStep) ||
    steps.find((step) => ['ready', 'in_progress'].includes(step.status)) ||
    null
  const questionCount = currentStep?.questionCount || EXPECTED_QUESTIONS
  const durationMinutes = currentStep?.durationMinutes || 60
  const attemptsUsed = currentStep?.attemptsUsed || 0
  const canTakeExam = Boolean(exam?.credentialsApproved) &&
    ['ready', 'in_progress'].includes(currentStep?.status) &&
    !currentStep?.activeAttempt &&
    attemptsUsed < MAX_ATTEMPTS
  const awaitingReview = Boolean(currentStep?.latestSubmission) && !currentStep?.secondChanceGranted
  const canUseSecondChance = Boolean(currentStep?.secondChanceGranted) &&
    attemptsUsed < MAX_ATTEMPTS
  const generalStep = steps.find((step) => step.key === 'general')
  const iqStep = steps.find((step) => step.key === 'iq')
  const roleStep = steps.find((step) => step.key === 'role')
  const waitingForRoleApproval = Boolean(exam?.awaitingRoleApproval)

  if (phase === 'intro') {
    const locked = !exam?.credentialsApproved
    const waitingForExam =
      !locked &&
      !exam?.secondChanceGranted &&
      !exam?.latestResult &&
      !['ready', 'in_progress'].includes(exam?.examStatus)
    const gated = locked || waitingForExam

    return (
      <div className="user-page exam-page">
        <header className="exam-header">
          <div>
            <p className="user-eyebrow">My account</p>
            <h1 className="user-title">Exam</h1>
            <p className="user-subtitle">
              {locked
                ? 'Your exam opens after HR approves your credentials and allows you to take it.'
                : waitingForExam
                  ? 'Your credentials are approved. HR will allow the exam next.'
                  : 'Complete General, IQ, then Role-based exams in order. Scores are for HR review only.'}
            </p>
          </div>
          <span className={`status ${gated ? 'status--warning' : 'status--info'}`}>
            {exam?.secondChanceGranted
              ? 'Second chance'
              : locked
                ? 'Locked'
                : waitingForExam
                  ? 'Credentials approved'
                  : 'Ready'}
          </span>
        </header>

        <section className="user-panel" aria-labelledby="exam-access-heading">
          <div className="exam-access">
            <span className={`exam-access__icon ${gated ? 'is-warning' : ''}`}>
              {gated ? <IoIosAlert size={28} aria-hidden="true" /> : <IoIosOpen size={28} aria-hidden="true" />}
            </span>
            <div className="exam-access__text">
              <h2 id="exam-access-heading">
                {exam?.secondChanceGranted
                  ? 'Your second chance is ready'
                  : locked
                    ? 'Waiting for credential approval'
                    : waitingForExam
                      ? 'Waiting for HR to allow your exam'
                      : 'Your exam is ready'}
              </h2>
              <p>
                {locked
                  ? 'Complete your credentials and wait for HR to approve them. We will email you when they are approved.'
                  : waitingForExam
                    ? 'HR approved your credentials. You can take the exam as soon as HR allows it. We will email you when it opens.'
                    : exam?.secondChanceGranted
                      ? 'HR reviewed your first attempt and gave you one more chance. The 1-hour timer starts when you begin.'
                      : 'HR approved your credentials and allowed you to take the exam. The 1-hour timer starts when you begin.'}
              </p>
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
        </section>

        <section className="user-panel" aria-labelledby="exam-stepper-heading">
          <h2 id="exam-stepper-heading" className="exam-section-heading">Exam sequence</h2>
          <ol className="exam-stepper">
            {(steps.length ? steps : [
              { key: 'general', label: 'General', status: 'locked' },
              { key: 'iq', label: 'IQ', status: 'locked' },
              { key: 'role', label: 'Role-based', status: 'locked' },
            ]).map((step, index) => (
              <li
                key={step.key}
                className={`exam-stepper__step ${
                  step.key === 'role' && waitingForRoleApproval
                    ? 'is-waiting'
                    : `is-${step.status}`
                }`}
              >
                <span className="exam-stepper__number">{index + 1}</span>
                <div>
                  <strong>{step.label}</strong>
                  <span>
                    {step.key === 'role' && waitingForRoleApproval ? 'Waiting for HR approval' :
                      step.status === 'passed' ? 'Completed' :
                      step.status === 'in_progress' ? 'In progress' :
                      step.status === 'ready' ? 'Ready' :
                      step.status === 'failed' ? 'Retake review' :
                      step.status === 'submitted' ? 'Submitted' : 'Locked'}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="user-panel" aria-labelledby="exam-rules-heading">
          <div className="creds-section__head">
            <h2 id="exam-rules-heading" className="exam-section-heading">
              Before you begin
            </h2>
          </div>
          <ul className="exam-rules">
            <li><strong>{questionCount}</strong><span>multiple-choice questions</span></li>
            <li><strong>{durationMinutes} min</strong><span>time limit</span></li>
            <li><strong>{currentStep?.label || 'Current exam'}</strong><span>current step</span></li>
          </ul>
          <p className="user-subtitle">
            You can flag questions to review before submitting. Your answers are saved on the server;
            HR will review them after you submit.
          </p>
          {exam?.usingPlaceholder && (
            <p className="user-hint">
              All roles use the same placeholder question set for now.
            </p>
          )}
          {message && <p className="exam-message" role="status">{message}</p>}
          <div className="exam-intro__actions">
            {canTakeExam ? (
              <button type="button" className="user-btn" onClick={() => beginExam(currentStep?.key)} disabled={busy}>
                {busy
                  ? 'Opening exam…'
                  : exam?.secondChanceGranted
                    ? `Use second chance (${currentStep?.label} exam)`
                    : currentStep?.key === 'general'
                      ? 'Start General exam'
                      : currentStep?.key === 'iq'
                        ? 'Start IQ exam'
                        : 'Start Role-based exam'}
              </button>
            ) : waitingForRoleApproval ? (
              <p className="exam-next-action" role="status">
                <strong>Waiting for HR review</strong>
                <span>HR will review your IQ exam. The Role-based exam unlocks after HR approval.</span>
              </p>
            ) : (
              <Link to={credentialsTo(id)} className="user-btn user-btn--ghost">
                Review my credentials
              </Link>
            )}
            <p className="user-hint">
              {locked
                ? 'No action is needed until HR approves your details.'
                : waitingForExam
                  ? 'No action is needed until HR allows the exam.'
                  : awaitingReview
                    ? 'Your latest exam is with HR for review.'
                    : 'The timer starts only when you press the button.'}
            </p>
          </div>
        </section>
      </div>
    )
  }

  if (phase === 'taking') {
    const question = questions[current]
    const isLast = current === questions.length - 1
    const answeredCount = answers.filter((value) => value >= 0).length

    return (
      <div className="user-page exam-page">
        <header className="exam-header">
          <div>
            <p className="user-eyebrow">My account</p>
            <h1 className="user-title">Exam</h1>
            <p className="user-subtitle">Answer all questions, then submit your result.</p>
          </div>
          <span className="status status--warning">In progress</span>
        </header>

        <section className="user-panel" aria-labelledby="exam-question-heading">
          <div className="exam-bar">
            <strong id="exam-question-heading">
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
              <IoIosTime size={18} aria-hidden="true" /> {formatTime(timeLeft)}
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

          <nav className="exam-nav" aria-label="Question navigator">
            {questions.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Go to question ${index + 1}`}
                aria-current={index === current ? 'step' : undefined}
                onClick={() => setCurrent(index)}
                className={`exam-nav__btn ${answers[index] >= 0 ? 'is-answered' : ''} ${
                  index === current ? 'is-current' : ''
                } ${flagged.includes(index) ? 'is-flagged' : ''}`}
              >
                {index + 1}
              </button>
            ))}
          </nav>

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
              <button
                type="button"
                className="user-btn user-btn--ghost"
                onClick={toggleFlag}
                aria-pressed={flagged.includes(current)}
              >
                <IoIosFlag size={16} aria-hidden="true" />
                {flagged.includes(current) ? 'Unflag' : 'Flag for review'}
              </button>
            </div>
            <div className="exam-actions__group">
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
                className="user-btn"
                onClick={() => submitAnswers(answers)}
                disabled={busy}
              >
                {busy ? 'Submitting…' : 'Submit exam'}
              </button>
            </div>
          </div>
          {message && <p className="exam-message" role="status">{message}</p>}
          <p className="user-hint">
            {answeredCount} of {questions.length} answered
            {flagged.length > 0 ? ` · ${flagged.length} flagged` : ''}
          </p>
        </section>
      </div>
    )
  }

  return (
    <div className="user-page exam-page">
      <header className="exam-header">
        <div>
          <p className="user-eyebrow">My account</p>
          <h1 className="user-title">Exam submitted</h1>
          <p className="user-subtitle">Your answers are saved for HR review.</p>
        </div>
        <span className="status status--info">
          Submitted
        </span>
      </header>

      <section className="user-panel" aria-labelledby="exam-result-heading">
        <div className="exam-result">
          <div className="exam-result__text">
            <h2 id="exam-result-heading">{result?.stepLabel || result?.step || 'Exam'} exam submitted</h2>
            <p>
              Submitted {formatDate(result?.submittedAt)}. Your score is not shown.
            </p>
          </div>
        </div>
        {result?.late && (
          <p className="exam-note">This attempt was submitted after the time limit.</p>
        )}
      </section>

      <section className="user-panel" aria-labelledby="exam-next-heading">
        <div className="creds-section__head">
          <h2 id="exam-next-heading" className="exam-section-heading">What happens next</h2>
        </div>
        <p className="user-subtitle">
          {result?.nextStepUnlocked && result?.nextStep === 'iq'
            ? 'General exam complete. Your IQ exam is ready.'
            : result?.awaitingHrReview
              ? 'IQ exam submitted. Waiting for HR review before the Role-based exam can unlock.'
            : canUseSecondChance
              ? 'HR has granted your second chance. You can take the exam one more time.'
              : 'HR will review your answers and decide the next step. A second chance is only offered after a failed attempt.'}
        </p>
        {message && <p className="exam-message" role="status">{message}</p>}
        <div className="exam-actions">
          <Link to={homeTo} className="user-btn user-btn--ghost">
            Back to dashboard
          </Link>
          {result?.nextStepUnlocked && (
            <button type="button" className="user-btn" onClick={() => beginExam(result.nextStep)} disabled={busy}>
              {busy
                ? 'Opening exam…'
                : result.nextStep === 'iq'
                  ? 'Take IQ exam'
                  : result.nextStep === 'role'
                    ? 'Start Role-based exam'
                    : 'Start next exam'}
            </button>
          )}
          {canUseSecondChance && (
            <button type="button" className="user-btn" onClick={beginExam} disabled={busy}>
              {busy ? 'Opening exam…' : 'Use second chance'}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}

const credentialsTo = (id) => `/user/${id ?? '1'}/credentials`
