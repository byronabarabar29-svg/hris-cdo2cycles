import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  IoIosCheckmarkCircle,
  IoIosCloseCircle,
  IoIosFlag,
  IoIosOpen,
  IoIosTime,
} from 'react-icons/io'
import './User.css'
import './Exam.css'

/* Sample exam only — no HR check, no submission, no server calls. */
const questions = [
  {
    question: 'Before starting a motorcycle service, what should you check first?',
    options: [
      "The owner's manual and service history",
      'Only the tire pressure',
      'The colour of the battery',
      'Nothing; start immediately',
    ],
    correct: 0,
  },
  {
    question: 'Which tool measures engine compression?',
    options: ['Torque wrench', 'Compression gauge', 'Feeler gauge', 'Tyre gauge'],
    correct: 1,
  },
  {
    question: 'How should you respond when a customer disputes an invoice?',
    options: [
      'Argue until they agree',
      'Ignore the concern',
      'Listen, review the charges and explain clearly',
      'Discount the bill immediately',
    ],
    correct: 2,
  },
  {
    question: 'How often should a drive chain be checked for lubrication?',
    options: ['Once a year', 'Every service or as needed', 'Only when it breaks', 'Never'],
    correct: 1,
  },
  {
    question: 'Which PPE is required when handling battery acid?',
    options: [
      'Safety glasses and acid-resistant gloves',
      'Only a hair net',
      'No protection needed',
      'A cloth mask only',
    ],
    correct: 0,
  },
]

const DURATION = 15 * 60
const PASSING_PERCENT = 60

const formatTime = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

export const Exam = () => {
  const { id } = useParams()
  const homeTo = `/user/${id ?? '1'}/index`
  const [phase, setPhase] = useState('intro')
  const [answers, setAnswers] = useState({})
  const [current, setCurrent] = useState(0)
  const [flagged, setFlagged] = useState([])
  const [timeLeft, setTimeLeft] = useState(DURATION)

  useEffect(() => {
    if (phase !== 'taking') return undefined
    const timer = window.setInterval(() => setTimeLeft((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [phase])

  useEffect(() => {
    if (phase === 'taking' && timeLeft === 0) setPhase('result')
  }, [phase, timeLeft])

  const score = questions.reduce(
    (total, question, index) => total + (answers[index] === question.correct ? 1 : 0),
    0,
  )
  const passingScore = Math.ceil((questions.length * PASSING_PERCENT) / 100)
  const passed = score >= passingScore
  const answeredCount = Object.keys(answers).length

  const beginExam = () => {
    setAnswers({})
    setCurrent(0)
    setFlagged([])
    setTimeLeft(DURATION)
    setPhase('taking')
  }

  const chooseOption = (optionIndex) =>
    setAnswers((previous) => ({ ...previous, [current]: optionIndex }))

  const toggleFlag = () =>
    setFlagged((previous) =>
      previous.includes(current)
        ? previous.filter((item) => item !== current)
        : [...previous, current],
    )

  if (phase === 'intro') {
    return (
      <div className="user-page exam-page">
        <header className="exam-header">
          <div>
            <p className="user-eyebrow">My account</p>
            <h1 className="user-title">Exam</h1>
            <p className="user-subtitle">
              Complete the assessment below. Your result is for display only and is not sent to HR.
            </p>
          </div>
          <span className="status status--success">HR approved</span>
        </header>

        <section className="user-panel" aria-labelledby="exam-access-heading">
          <div className="exam-access">
            <span className="exam-access__icon">
              <IoIosOpen size={28} aria-hidden="true" />
            </span>
            <div className="exam-access__text">
              <h2 id="exam-access-heading">Access granted by HR</h2>
              <p>
                In the live app this exam opens only after HR gives you access. For this display it
                is open so you can preview the full experience.
              </p>
            </div>
            <span className="status status--success">Unlocked</span>
          </div>
        </section>

        <section className="user-panel" aria-labelledby="exam-rules-heading">
          <div className="creds-section__head">
            <h2 id="exam-rules-heading" className="exam-section-heading">
              Before you begin
            </h2>
          </div>
          <ul className="exam-rules">
            <li><strong>{questions.length}</strong><span>multiple-choice questions</span></li>
            <li><strong>15 min</strong><span>time limit</span></li>
            <li><strong>{PASSING_PERCENT}%</strong><span>passing score</span></li>
          </ul>
          <p className="user-subtitle">
            You can flag questions to review before submitting. Answers are kept in this browser session only.
          </p>
          <div className="exam-intro__actions">
            <button type="button" className="user-btn" onClick={beginExam}>
              Start exam
            </button>
            <p className="user-hint">Sample exam — no results are submitted.</p>
          </div>
        </section>
      </div>
    )
  }

  if (phase === 'taking') {
    const question = questions[current]
    const isLast = current === questions.length - 1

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
            <legend>{question.question}</legend>
            <div className="exam-options">
              {question.options.map((option, index) => (
                <label key={option} className="exam-option">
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

          <div className="exam-nav" aria-label="Question navigator">
            {questions.map((item, index) => (
              <button
                key={item.question}
                type="button"
                aria-label={`Go to question ${index + 1}`}
                aria-current={index === current ? 'step' : undefined}
                onClick={() => setCurrent(index)}
                className={`exam-nav__btn ${answers[index] !== undefined ? 'is-answered' : ''} ${
                  index === current ? 'is-current' : ''
                } ${flagged.includes(index) ? 'is-flagged' : ''}`}
              >
                {index + 1}
              </button>
            ))}
          </div>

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
              <button type="button" className="user-btn" onClick={() => setPhase('result')}>
                Submit exam
              </button>
            </div>
          </div>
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
          <h1 className="user-title">Exam result</h1>
          <p className="user-subtitle">A preview of your result and answer review.</p>
        </div>
        <span className={`status ${passed ? 'status--success' : 'status--danger'}`}>
          {passed ? 'Passed' : 'Not passed'}
        </span>
      </header>

      <section className="user-panel" aria-labelledby="exam-result-heading">
        <div className="exam-result">
          <span className="exam-result__score">
            {Math.round((score / questions.length) * 100)}%
          </span>
          <div className="exam-result__text">
            <h2 id="exam-result-heading">You answered {score} of {questions.length} correctly</h2>
            <p>
              Passing score is {passingScore} of {questions.length} ({PASSING_PERCENT}%).
              {' '}{answeredCount < questions.length
                ? `You left ${questions.length - answeredCount} question(s) unanswered.`
                : 'You answered every question.'}
            </p>
          </div>
          {passed ? (
            <IoIosCheckmarkCircle size={40} className="exam-result__icon is-pass" aria-hidden="true" />
          ) : (
            <IoIosCloseCircle size={40} className="exam-result__icon is-fail" aria-hidden="true" />
          )}
        </div>
        <p className="exam-note">
          Preview only — this result was not saved or shared with HR.
        </p>
      </section>

      <section className="user-panel" aria-labelledby="exam-review-heading">
        <div className="creds-section__head">
          <h2 id="exam-review-heading" className="exam-section-heading">
            Answer review
          </h2>
        </div>
        {questions.map((question, index) => {
          const chosen = answers[index]
          const correct = chosen === question.correct
          return (
            <div key={question.question} className="exam-review__item">
              <h3>{index + 1}. {question.question}</h3>
              <p className={`exam-review__answer ${correct ? 'is-correct' : 'is-wrong'}`}>
                {correct ? <IoIosCheckmarkCircle size={16} aria-hidden="true" /> : <IoIosCloseCircle size={16} aria-hidden="true" />}
                {' '}{chosen === undefined ? 'No answer' : question.options[chosen]}
              </p>
              {!correct && (
                <p className="exam-review__answer">
                  <span>Correct answer: {question.options[question.correct]}</span>
                </p>
              )}
            </div>
          )
        })}
      </section>

      <div className="exam-actions">
        <Link to={homeTo} className="user-btn user-btn--ghost">
          Back to dashboard
        </Link>
        <button type="button" className="user-btn" onClick={beginExam}>
          Retake exam
        </button>
      </div>
    </div>
  )
}
