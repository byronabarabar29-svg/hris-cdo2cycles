import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import Swal from 'sweetalert2'
import {
  LuArrowLeft,
  LuCheck,
  LuCircleAlert,
  LuCircleCheck,
  LuClipboardCheck,
  LuPlus,
  LuRefreshCw,
  LuSave,
  LuSparkles,
  LuTrash2,
  LuUpload,
  LuDownload,
} from 'react-icons/lu'
import { api } from '../../api.js'
import { SkeletonList } from '../../components/SkeletonList.jsx'
import { useSession } from '../../layout/SessionGuard.jsx'
import { isManager } from '../../utils/roles.js'
import { downloadExamJson, parseExamJson } from './examJson.js'
import '../admin-modal.css'
import './ExamEditor.css'

const MAX_QUESTIONS = 50
const OPTION_LETTERS = ['A', 'B', 'C', 'D']

let localQuestionId = 0

const blankQuestion = () => ({
  id: `local-${Date.now()}-${(localQuestionId += 1)}`,
  prompt: '',
  options: ['', '', '', ''],
  answer: 0,
})

const questionsFrom = (exam) =>
  (exam?.questions || []).map((question) => ({
    id: question.id,
    prompt: question.prompt,
    options: (question.options || []).slice(0, OPTION_LETTERS.length).concat(
      Array(Math.max(0, OPTION_LETTERS.length - (question.options?.length || 0))).fill('')
    ),
    answer: Number.isInteger(question.answer) ? question.answer : 0,
  }))

const formFrom = (exam) => ({
  title: exam?.title || '',
  passingPercent: exam?.passingPercent ?? 60,
  durationMinutes: exam?.durationMinutes ?? 60,
  questions: questionsFrom(exam),
})

const statusClass = (status) =>
  ({ draft: 'status--warning', published: 'status--success', archived: '' })[status] || ''

const statusLabel = (status) =>
  ({ draft: 'Draft', published: 'Published', archived: 'Archived' })[status] || status

const clientProblem = (questions) => {
  for (let index = 0; index < questions.length; index += 1) {
    const question = questions[index]
    if (!question.prompt.trim()) return `Question ${index + 1} needs a prompt.`
    if (question.options.some((option) => !option.trim())) {
      return `Question ${index + 1} needs all four options.`
    }
  }
  return ''
}

/** Shared builder/review screen. The review mode is read-only and shows the
    correct answer highlighted; publishing is restricted to managers. */
export const ExamEditor = ({ examId: examIdProp, mode: modeProp }) => {
  const navigate = useNavigate()
  const params = useParams()
  const location = useLocation()
  const examId = examIdProp || params.id
  const mode = modeProp || (location.pathname.endsWith('/review') ? 'review' : 'edit')
  const { user } = useSession()
  const canPublish = isManager(user)

  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [exam, setExam] = useState(null)
  const [form, setForm] = useState(formFrom(null))
  const [ai, setAi] = useState({ configured: false })
  const [activeTab, setActiveTab] = useState('manual')
  const [aiForm, setAiForm] = useState({ count: 50, difficulty: 'standard', focus: '' })
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState(null)
  const importInputRef = useRef(null)

  useEffect(() => {
    let active = true
    setLoadState('loading')
    setLoadError('')

    api
      .getAdminExam(examId)
      .then((data) => {
        if (!active) return
        const loaded = data.exam || data
        setExam(loaded)
        setForm(formFrom(loaded))
        setAi(data.ai || { configured: false })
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
  }, [examId, reloadKey])

  const readOnly = mode === 'review' || exam?.status !== 'draft'
  const questionCount = form.questions.length
  const complete = questionCount === MAX_QUESTIONS
  const letters = useMemo(() => OPTION_LETTERS, [])

  const updateField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }))
  }

  const updateQuestion = (index, patch) => {
    setForm((current) => ({
      ...current,
      questions: current.questions.map((question, position) =>
        position === index ? { ...question, ...patch } : question
      ),
    }))
  }

  const updateOption = (index, optionIndex, value) => {
    setForm((current) => ({
      ...current,
      questions: current.questions.map((question, position) =>
        position === index
          ? {
              ...question,
              options: question.options.map((option, optionPosition) =>
                optionPosition === optionIndex ? value : option
              ),
            }
          : question
      ),
    }))
  }

  const addQuestion = () => {
    if (questionCount >= MAX_QUESTIONS) return
    setForm((current) => ({ ...current, questions: [...current.questions, blankQuestion()] }))
    setNotice(null)
  }

  const removeQuestion = (index) => {
    setForm((current) => ({
      ...current,
      questions: current.questions.filter((_, position) => position !== index),
    }))
    setNotice(null)
  }

  const exportJson = () => {
    downloadExamJson(form, exam?.title || exam?.roleLabel)
    setNotice({ kind: 'success', text: 'Exam JSON downloaded.' })
  }

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      setNotice({ kind: 'error', text: 'The JSON file is too large. Use a file smaller than 2 MB.' })
      return
    }

    try {
      const text = await file.text()
      const imported = parseExamJson(text)
      if (form.questions.length > 0) {
        const { isConfirmed } = await Swal.fire({
          icon: 'question',
          title: 'Replace current draft?',
          text: `Import ${imported.questions.length} question${imported.questions.length === 1 ? '' : 's'} and replace the current draft content?`,
          showCancelButton: true,
          confirmButtonText: 'Replace and import',
          cancelButtonText: 'Cancel',
          reverseButtons: true,
        })
        if (!isConfirmed) return
      }

      setForm((current) => ({
        title: imported.title ?? current.title,
        passingPercent: imported.passingPercent ?? current.passingPercent,
        durationMinutes: imported.durationMinutes ?? current.durationMinutes,
        questions: imported.questions,
      }))
      setActiveTab('manual')
      setNotice({
        kind: 'success',
        text: imported.questions.length === MAX_QUESTIONS
          ? 'JSON imported. Review the questions, then save the draft.'
          : `JSON imported with ${imported.questions.length} questions. Add ${MAX_QUESTIONS - imported.questions.length} more before publishing.`,
      })
    } catch (requestError) {
      setNotice({
        kind: 'error',
        text: requestError instanceof Error ? requestError.message : 'We could not read this JSON file.',
      })
    }
  }

  const payload = () => ({
    title: form.title.trim(),
    passingPercent: Number(form.passingPercent),
    durationMinutes: Number(form.durationMinutes),
    questions: form.questions.map((question) => ({
      id: question.id,
      prompt: question.prompt.trim(),
      options: question.options.map((option) => option.trim()),
      answer: question.answer,
    })),
  })

  const saveDraft = async () => {
    const problem = clientProblem(form.questions)
    if (problem) {
      setNotice({ kind: 'error', text: problem })
      return null
    }

    setBusy('save')
    setNotice(null)
    try {
      const updated = await api.updateAdminExam(examId, payload())
      setExam(updated)
      setForm(formFrom(updated))
      setNotice({ kind: 'success', text: 'Draft saved.' })
      return updated
    } catch (requestError) {
      setNotice({ kind: 'error', text: requestError.message })
      return null
    } finally {
      setBusy('')
    }
  }

  const goReview = async () => {
    const updated = await saveDraft()
    if (updated) navigate(`/admin/exams/${examId}/review`)
  }

  const generate = async () => {
    if (!ai.configured) return
    const count = Number(aiForm.count)
    if (!Number.isInteger(count) || count < 1 || count > MAX_QUESTIONS) {
      setNotice({ kind: 'error', text: `Choose between 1 and ${MAX_QUESTIONS} questions.` })
      return
    }

    setBusy('generate')
    setNotice(null)
    try {
      const data = await api.generateExamQuestions(examId, {
        count,
        difficulty: aiForm.difficulty,
        focus: aiForm.focus.trim(),
      })
      setExam(data.exam)
      setForm(formFrom(data.exam))
      setActiveTab('manual')
      setNotice({ kind: 'success', text: data.message })
    } catch (requestError) {
      setNotice({ kind: 'error', text: requestError.message })
    } finally {
      setBusy('')
    }
  }

  const publish = async () => {
    if (!canPublish || exam?.status !== 'draft' || !complete) return
    setBusy('publish')
    setNotice(null)
    try {
      const data = await api.publishExam(examId)
      setExam((current) => ({
        ...current,
        status: 'published',
        publishedAt: data.exam?.publishedAt || new Date().toISOString(),
      }))
      setNotice({ kind: 'success', text: data.message })
    } catch (requestError) {
      setNotice({ kind: 'error', text: requestError.message })
    } finally {
      setBusy('')
    }
  }

  const startNewVersion = async () => {
    const { isConfirmed } = await Swal.fire({
      icon: 'question',
      title: 'Create a new draft version',
      text: `Copy ${exam.title} v${exam.version} into a new editable draft? Applicants keep this version until the new one is published.`,
      showCancelButton: true,
      confirmButtonText: 'Create draft',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
    })
    if (!isConfirmed) return

    setBusy('version')
    setNotice(null)
    try {
      const created = await api.newExamVersion(examId)
      navigate(`/admin/exams/${created.id}/edit`)
    } catch (requestError) {
      setNotice({ kind: 'error', text: requestError.message })
      setBusy('')
    }
  }

  if (loadState === 'loading') {
    return (
      <div className="exam-editor px-(--space-16) py-(--space-32)">
        <SkeletonList framed rows={6} label="Loading exam…" />
      </div>
    )
  }

  if (loadState === 'error') {
    return (
      <div className="exam-editor px-(--space-16) py-(--space-32)">
        <div role="alert" className="exam-editor__notice exam-editor__notice--error">
          <LuCircleAlert aria-hidden="true" />
          <span>We could not load this exam. {loadError}</span>
          <button type="button" className="exam-editor__link" onClick={() => setReloadKey((key) => key + 1)}>
            <LuRefreshCw aria-hidden="true" /> Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="exam-editor mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <div className="exam-editor__head">
        <div>
          <Link to="/admin/exams" className="exam-editor__back">
            <LuArrowLeft aria-hidden="true" /> Back to exams
          </Link>
          <h1 className="exam-editor__title">
            {mode === 'review' ? 'Review exam' : readOnly ? 'Published exam' : 'Edit exam'}
          </h1>
          <p className="exam-editor__subtitle">
            {exam.roleLabel} · {exam.title}
          </p>
        </div>
        <div className="exam-editor__meta" aria-label="Exam details">
          <span>Version {exam.version}</span>
          <span className={`status ${statusClass(exam.status)}`}>{statusLabel(exam.status)}</span>
          <span>
            {questionCount} of {MAX_QUESTIONS} questions
          </span>
        </div>
      </div>

      {notice && (
        <p
          role={notice.kind === 'error' ? 'alert' : 'status'}
          className={`exam-editor__notice exam-editor__notice--${notice.kind}`}
        >
          {notice.kind === 'error' ? <LuCircleAlert aria-hidden="true" /> : <LuCircleCheck aria-hidden="true" />}
          <span>{notice.text}</span>
        </p>
      )}

      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="exam-editor__file-input"
        onChange={handleImportFile}
        aria-label="Import exam JSON"
      />

      {readOnly && mode === 'edit' && (
        <p className="admin-modal__note">
          This exam is {exam.status === 'published' ? 'published' : 'archived'} and cannot be edited. Create a
          new draft version if the questions need to change. Applicants already allowed keep this version.
        </p>
      )}

      {readOnly ? (
        <section aria-labelledby="exam-review-heading" className="exam-editor__section">
          <div className="exam-editor__section-head">
            <h2 id="exam-review-heading">Questions and answers</h2>
            <p className="exam-editor__hint">
              {exam.passingPercent}% to pass · {exam.durationMinutes}-minute limit · {questionCount}{' '}
              questions
            </p>
          </div>

          {questionCount === 0 && (
            <div className="exam-editor__empty">
              <p className="m-0 text-sm text-(--ink)">This exam has no questions yet.</p>
              <Link to={`/admin/exams/${examId}/edit`} className="exam-editor__link">
                Open the editor
              </Link>
            </div>
          )}

          {questionCount > 0 && (
            <ol className="exam-review-list">
              {form.questions.map((question, index) => (
                <li key={question.id} className="exam-review-question">
                  <div className="exam-review-question__head">
                    <p className="exam-review-question__number">Question {index + 1}</p>
                    <span className="status status--success">
                      Correct answer: {letters[question.answer]}
                    </span>
                  </div>
                  <p className="exam-review-question__prompt">{question.prompt}</p>
                  <ul className="exam-review-options">
                    {question.options.map((option, optionIndex) => {
                      const correct = optionIndex === question.answer
                      return (
                        <li key={optionIndex} className={correct ? 'is-correct' : ''}>
                          <span className="exam-review-option__letter" aria-hidden="true">
                            {letters[optionIndex]}
                          </span>
                          <span className="exam-review-option__text">{option}</span>
                          {correct && (
                            <span className="exam-review-option__badge">
                              <LuCircleCheck aria-hidden="true" /> Correct
                            </span>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </li>
              ))}
            </ol>
          )}

          {!complete && questionCount > 0 && (
            <p className="admin-modal__note">
              Add the remaining {MAX_QUESTIONS - questionCount} questions before this exam can be
              published.
            </p>
          )}

          <div className="exam-editor__actions">
            <button
              type="button"
              className="exam-editor__btn exam-editor__btn--ghost"
              onClick={exportJson}
            >
              <LuDownload aria-hidden="true" /> Export JSON
            </button>
            {exam.status !== 'draft' ? (
              <>
                <p className="exam-editor__action-note">
                  <LuCircleCheck aria-hidden="true" />
                  {exam.status === 'published'
                    ? `Published. New exam access for ${exam.roleLabel} uses this version.`
                    : 'Archived. Past attempts keep resolving this version.'}
                </p>
                <button
                  type="button"
                  className="exam-editor__btn exam-editor__btn--primary"
                  onClick={startNewVersion}
                  disabled={busy === 'version'}
                >
                  <LuPlus aria-hidden="true" />
                  {busy === 'version' ? 'Creating…' : 'New draft version'}
                </button>
              </>
            ) : canPublish ? (
              <button
                type="button"
                className="exam-editor__btn exam-editor__btn--primary"
                onClick={publish}
                disabled={busy === 'publish' || !complete}
              >
                <LuClipboardCheck aria-hidden="true" />
                {busy === 'publish' ? 'Publishing…' : 'Publish exam'}
              </button>
            ) : (
              <p className="exam-editor__action-note">
                Only RST Admin or Sudo can publish an exam. Ask a manager to review and publish it.
              </p>
            )}

            {exam.status === 'draft' && (
              <Link to={`/admin/exams/${examId}/edit`} className="exam-editor__btn exam-editor__btn--ghost">
                Back to editor
              </Link>
            )}
          </div>
        </section>
      ) : (
        <>
          <section aria-labelledby="exam-settings-heading" className="exam-editor__section">
            <div className="exam-editor__section-head">
              <h2 id="exam-settings-heading">Exam settings</h2>
              <p className="exam-editor__hint">These apply to everyone who takes this version.</p>
            </div>
            <div className="exam-editor__settings">
              <div className="admin-modal__field exam-editor__settings-title">
                <label htmlFor="exam-title">Exam title (required)</label>
                <input
                  id="exam-title"
                  type="text"
                  value={form.title}
                  maxLength={160}
                  onChange={(event) => updateField('title', event.target.value)}
                />
              </div>
              <div className="admin-modal__field">
                <label htmlFor="exam-passing">Passing percent</label>
                <input
                  id="exam-passing"
                  type="number"
                  min="1"
                  max="100"
                  value={form.passingPercent}
                  onChange={(event) => updateField('passingPercent', event.target.value)}
                />
              </div>
              <div className="admin-modal__field">
                <label htmlFor="exam-duration">Time limit (minutes)</label>
                <input
                  id="exam-duration"
                  type="number"
                  min="1"
                  max="600"
                  value={form.durationMinutes}
                  onChange={(event) => updateField('durationMinutes', event.target.value)}
                />
              </div>
            </div>
          </section>

          <div className="exam-editor__tabs" role="group" aria-label="Question source">
            <button
              type="button"
              className={`exam-editor__tab${activeTab === 'manual' ? ' is-active' : ''}`}
              aria-pressed={activeTab === 'manual'}
              onClick={() => setActiveTab('manual')}
            >
              Manual questions
            </button>
            <button
              type="button"
              className={`exam-editor__tab${activeTab === 'ai' ? ' is-active' : ''}`}
              aria-pressed={activeTab === 'ai'}
              onClick={() => setActiveTab('ai')}
            >
              Generate with AI {ai.configured ? '' : '(inactive)'}
            </button>
          </div>

          {activeTab === 'manual' ? (
            <section aria-labelledby="manual-questions-heading" className="exam-editor__section">
              <div className="exam-editor__section-head">
                <h2 id="manual-questions-heading">Questions</h2>
                <p className="exam-editor__count">
                  {questionCount} of {MAX_QUESTIONS} added
                </p>
              </div>

              <div className="exam-editor__toolbar">
                <button
                  type="button"
                  className="exam-editor__btn exam-editor__btn--ghost"
                  onClick={addQuestion}
                  disabled={questionCount >= MAX_QUESTIONS}
                >
                  Add question
                </button>
                <button
                  type="button"
                  className="exam-editor__btn exam-editor__btn--ghost"
                  onClick={() => importInputRef.current?.click()}
                >
                  <LuUpload aria-hidden="true" /> Import JSON
                </button>
                <button
                  type="button"
                  className="exam-editor__btn exam-editor__btn--ghost"
                  onClick={exportJson}
                >
                  <LuDownload aria-hidden="true" /> Export JSON
                </button>
                {!complete && (
                  <p className="exam-editor__hint">
                    A draft can stay partial. Publishing needs all {MAX_QUESTIONS} questions.
                  </p>
                )}
              </div>

              {questionCount === 0 ? (
                <div className="exam-editor__empty">
                  <p className="m-0 text-sm text-(--ink)">No questions yet.</p>
                  <p className="m-0 text-sm text-(--muted)">
                    Add them one by one, or use the AI tab to generate a draft.
                  </p>
                  <button type="button" className="exam-editor__btn exam-editor__btn--primary" onClick={addQuestion}>
                    Add first question
                  </button>
                </div>
              ) : (
                <ol className="exam-question-list">
                  {form.questions.map((question, index) => (
                    <li key={question.id} className="exam-question">
                      <div className="exam-question__head">
                        <h3 className="exam-question__legend">Question {index + 1}</h3>
                        <button
                          type="button"
                          className="exam-question__remove"
                          onClick={() => removeQuestion(index)}
                          aria-label={`Remove question ${index + 1}`}
                        >
                          <LuTrash2 aria-hidden="true" /> Remove
                        </button>
                      </div>

                      <div className="admin-modal__field">
                        <label htmlFor={`question-${index}-prompt`}>Question prompt (required)</label>
                        <textarea
                          id={`question-${index}-prompt`}
                          rows={2}
                          maxLength={2000}
                          value={question.prompt}
                          onChange={(event) => updateQuestion(index, { prompt: event.target.value })}
                          placeholder="e.g. A customer reports a squealing front brake. What should you check first?"
                        />
                      </div>

                      <fieldset className="exam-question__options">
                        <legend>Options (required). Choose the correct answer.</legend>
                        {question.options.map((option, optionIndex) => {
                          const correct = question.answer === optionIndex
                          return (
                            <div key={optionIndex} className={`exam-option${correct ? ' is-correct' : ''}`}>
                              <input
                                type="radio"
                                name={`correct-${question.id}`}
                                checked={correct}
                                onChange={() => updateQuestion(index, { answer: optionIndex })}
                                aria-label={`Mark option ${letters[optionIndex]} as the correct answer`}
                              />
                              <span className="exam-option__letter" aria-hidden="true">
                                {letters[optionIndex]}
                              </span>
                              <input
                                className="exam-option__text"
                                type="text"
                                maxLength={500}
                                value={option}
                                onChange={(event) => updateOption(index, optionIndex, event.target.value)}
                                aria-label={`Option ${letters[optionIndex]}`}
                                placeholder={`Option ${letters[optionIndex]}`}
                              />
                              {correct && (
                                <span className="exam-option__badge">
                                  <LuCheck aria-hidden="true" /> Correct
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </fieldset>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : (
            <section aria-labelledby="ai-questions-heading" className="exam-editor__section">
              <div className="exam-ai">
                <div className="exam-ai__head">
                  <LuSparkles size={28} aria-hidden="true" />
                  <div>
                    <h2 id="ai-questions-heading">Generate with AI</h2>
                    <p className="exam-editor__hint">
                      AI writes a draft from the role title. You still review every question before
                      publishing.
                    </p>
                  </div>
                </div>

                {!ai.configured ? (
                  <p className="admin-modal__note">
                    AI generation is inactive. Add <code>AI_API_KEY</code> to the server environment to
                    enable it. Manual entry works without it.
                  </p>
                ) : (
                  <>
                    <div className="exam-ai__grid">
                      <div className="admin-modal__field">
                        <label htmlFor="ai-count">Number of questions</label>
                        <input
                          id="ai-count"
                          type="number"
                          min="1"
                          max={MAX_QUESTIONS}
                          value={aiForm.count}
                          onChange={(event) =>
                            setAiForm((current) => ({ ...current, count: event.target.value }))
                          }
                        />
                      </div>
                      <div className="admin-modal__field">
                        <label htmlFor="ai-difficulty">Difficulty</label>
                        <select
                          id="ai-difficulty"
                          value={aiForm.difficulty}
                          onChange={(event) =>
                            setAiForm((current) => ({ ...current, difficulty: event.target.value }))
                          }
                        >
                          <option value="basic">Basic</option>
                          <option value="standard">Standard</option>
                          <option value="advanced">Advanced</option>
                        </select>
                      </div>
                      <div className="admin-modal__field exam-ai__focus">
                        <label htmlFor="ai-focus">Focus areas (optional)</label>
                        <input
                          id="ai-focus"
                          type="text"
                          maxLength={300}
                          value={aiForm.focus}
                          onChange={(event) =>
                            setAiForm((current) => ({ ...current, focus: event.target.value }))
                          }
                          placeholder="e.g. customer service, safety, financing"
                        />
                      </div>
                    </div>

                    <p className="exam-editor__hint">
                      Generated questions replace the current draft questions. Review them in the manual
                      tab before publishing.
                    </p>

                    <div>
                      <button
                        type="button"
                        className="exam-editor__btn exam-editor__btn--primary"
                        onClick={generate}
                        disabled={busy === 'generate'}
                      >
                        <LuSparkles aria-hidden="true" />
                        {busy === 'generate' ? 'Generating…' : 'Generate questions'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </section>
          )}

          <div className="exam-editor__actions">
            <p className="exam-editor__action-note">
              {complete
                ? 'Ready to review. Publishing makes this the exam for the role.'
                : `${MAX_QUESTIONS - questionCount} more question${MAX_QUESTIONS - questionCount === 1 ? '' : 's'} needed before publishing.`}
            </p>
            <div className="exam-editor__action-buttons">
              <button
                type="button"
                className="exam-editor__btn exam-editor__btn--ghost"
                onClick={saveDraft}
                disabled={Boolean(busy)}
              >
                <LuSave aria-hidden="true" />
                {busy === 'save' ? 'Saving…' : 'Save draft'}
              </button>
              <button
                type="button"
                className="exam-editor__btn exam-editor__btn--primary"
                onClick={goReview}
                disabled={Boolean(busy)}
              >
                <LuClipboardCheck aria-hidden="true" />
                Review and publish
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
