import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import {
  LuArrowUpRight,
  LuBookOpen,
  LuCircleAlert,
  LuCircleCheck,
  LuClipboardCheck,
  LuClock,
  LuFileJson,
  LuPlus,
  LuRefreshCw,
  LuSearch,
  LuX,
} from "react-icons/lu";
import { FaTrash } from "react-icons/fa";
import { api } from "../../api.js";
import { SkeletonList } from "../../components/SkeletonList.jsx";
import { useSession } from "../../layout/SessionGuard.jsx";
import { isManager } from "../../utils/roles.js";
import { notify } from "../../utils/notify.js";
import { ExamCreateModal } from "../exams-components/ExamCreateModal.jsx";
import { ExamImportModal } from "../exams-components/ExamImportModal.jsx";
import "../admin-modal.css";
import "./AdminExams.css";

const resultOptions = [
  "All",
  "In progress",
  "Passed",
  "Not passed",
  "Retake granted",
];
const EXAM_KIND_ORDER = { general: 0, iq: 1, role: 2 };
const EXAM_KIND_LABELS = {
  general: "General exam",
  iq: "IQ exam",
  role: "Role-based exams",
};

const EXAM_STEP_ORDER = { general: 0, iq: 1, role: 2, legacy: 3 };

const takeOrdinal = (attempt) => {
  if (attempt === 1) return "1st take";
  if (attempt === 2) return "2nd take";
  return `${attempt}th take`;
};

const examTakeLabel = (item) => {
  const label = item.stepLabel.replace(" exam", "").replace(" exams", "");
  return `${label} ${takeOrdinal(item.attempt)}`;
};

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila",
      }).format(new Date(value))
    : "-";

const formatDateTime = (value) =>
  value
    ? new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Manila",
      }).format(new Date(value))
    : "-";

const minutesBetween = (start, end) => {
  if (!start || !end) return "-";
  const minutes = Math.round(
    (new Date(end).getTime() - new Date(start).getTime()) / 60_000,
  );
  return `${Math.max(0, minutes)} min`;
};

const outcomeOf = (item) => {
  if (!item?.submittedAt) return "In progress";
  if (item.passed) return "Passed";
  if (item.secondChanceGranted) return "Retake granted";
  return "Not passed";
};

const outcomeClass = (outcome) =>
  ({
    "In progress": "status--info",
    Passed: "status--success",
    "Not passed": "status--danger",
    "Retake granted": "status--warning",
  })[outcome] || "";

const examStatusLabel = (status) =>
  ({ draft: "Draft", published: "Published", archived: "Archived" })[status] ||
  status;

const statusClassOf = (status) =>
  ({ draft: "status--warning", published: "status--success", archived: "" })[
    status
  ] || "";

const initialsOf = (name) =>
  String(name)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

const chosenLabel = (question) =>
  question?.selected >= 0 ? question.options[question.selected] : "No answer";

const answerStats = (detail) => {
  const questions = detail?.questions || [];
  return {
    correct: questions.filter(
      (question) =>
        question.selected >= 0 && question.selected === question.answer,
    ).length,
    wrong: questions.filter(
      (question) =>
        question.selected >= 0 && question.selected !== question.answer,
    ).length,
    blank: questions.filter((question) => question.selected < 0).length,
  };
};

const reviewButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 px-(--space-14) rounded-(--radius-pill) border border-(--brand) text-xs font-bold uppercase tracking-wide text-brand hover:bg-info-bg";

const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 px-(--space-16) rounded-(--radius-pill) bg-(--brand) text-(--on-brand) text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) disabled:opacity-50 disabled:cursor-not-allowed";

const dangerButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 px-(--space-14) rounded-(--radius-pill) border border-(--danger) text-xs font-bold uppercase tracking-wide text-danger hover:bg-(--danger-bg) disabled:opacity-50 disabled:cursor-not-allowed";

/** HR-wide attempt list. Review opens one dialog with an overview and an
    answer-sheet view; `?attempt=<id>` lets profile/notification links land
    straight in that dialog. */
export const AdminExams = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useSession();
  const canManageExams = isManager(user);
  const attemptParam = searchParams.get("attempt");
  const activeTab =
    attemptParam || searchParams.get("tab") === "attempts"
      ? "attempts"
      : "exams";
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);

  const [items, setItems] = useState([]);
  const [attemptPage, setAttemptPage] = useState(1);
  const [attemptPages, setAttemptPages] = useState(1);
  const [attemptTotal, setAttemptTotal] = useState(0);
  const [settings, setSettings] = useState(null);
  const [counts, setCounts] = useState({
    total: 0,
    inProgress: 0,
    needsReview: 0,
    passed: 0,
  });
  const [loadState, setLoadState] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [resultFilter, setResultFilter] = useState("All");

  const [examSets, setExamSets] = useState([]);
  const [examSetsState, setExamSetsState] = useState("loading");
  const [examSetsError, setExamSetsError] = useState("");
  const [examFilter, setExamFilter] = useState("all");
  const [examBusy, setExamBusy] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const [detail, setDetail] = useState(null);
  const [detailState, setDetailState] = useState("idle");
  const [detailError, setDetailError] = useState("");
  const [detailNotice, setDetailNotice] = useState(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailReloadKey, setDetailReloadKey] = useState(0);
  const [view, setView] = useState("overview");
  const choiceDialogRef = useRef(null);
  const choiceTriggerRef = useRef(null);
  const [choiceRow, setChoiceRow] = useState(null);

  useEffect(() => {
    if (!choiceRow || !choiceDialogRef.current) return;
    if (!choiceDialogRef.current.open) choiceDialogRef.current.showModal();
  }, [choiceRow]);

  useEffect(() => {
    let active = true;
    setExamSetsState("loading");
    setExamSetsError("");

    api
      .listAdminExams()
      .then((data) => {
        if (!active) return;
        setExamSets(data.items || []);
        setExamSetsState("ready");
      })
      .catch((requestError) => {
        if (!active) return;
        setExamSetsError(requestError.message);
        setExamSetsState("error");
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    let active = true;
    setLoadState("loading");
    setLoadError("");

    api
      .listExamAttempts(`?page=${attemptPage}&limit=50`)
      .then((data) => {
        if (!active) return;
        setItems(data.items);
        setAttemptPages(data.pages || 1);
        setAttemptTotal(data.total ?? data.items.length);
        setSettings(data.settings);
        setCounts(data.counts);
        setLoadState("ready");
      })
      .catch((requestError) => {
        if (!active) return;
        setLoadError(requestError.message);
        setLoadState("error");
      });

    return () => {
      active = false;
    };
  }, [reloadKey, attemptPage]);

  // The URL owns the selected attempt so deep links open the same review dialog.
  useEffect(() => {
    if (!attemptParam) {
      setDetail(null);
      setDetailState("idle");
      setDetailError("");
      setDetailNotice(null);
      setView("overview");
      return undefined;
    }

    let active = true;
    setDetail(null);
    setDetailState("loading");
    setDetailError("");
    setDetailNotice(null);
    setView("overview");

    api
      .getExamReview(encodeURIComponent(attemptParam))
      .then((review) => {
        if (!active) return;
        setDetail(review);
        setDetailState("ready");
      })
      .catch((requestError) => {
        if (!active) return;
        setDetailError(requestError.message);
        setDetailState("error");
      });

    return () => {
      active = false;
    };
  }, [attemptParam, detailReloadKey]);

  // A native dialog traps focus, closes on Esc and returns focus on our terms.
  useEffect(() => {
    if (!attemptParam || !dialogRef.current) return undefined;
    if (!dialogRef.current.open) dialogRef.current.showModal();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [attemptParam]);

  const filteredAttempts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery =
        !needle ||
        `${item.applicant} ${item.position}`.toLowerCase().includes(needle);
      const matchesResult =
        resultFilter === "All" || outcomeOf(item) === resultFilter;
      return matchesQuery && matchesResult;
    });
  }, [items, query, resultFilter]);

  const filtered = useMemo(() => {
    const matchedKeys = new Set(
      filteredAttempts.map((item) => item.applicationId || item.id),
    );
    const grouped = new Map();
    for (const item of items) {
      const key = item.applicationId || item.id;
      if (!matchedKeys.has(key)) continue;
      if (!grouped.has(key)) {
        grouped.set(key, {
          key,
          applicationId: item.applicationId,
          applicant: item.applicant,
          position: item.position,
          attempts: [],
        });
      }
      grouped.get(key).attempts.push(item);
    }

    return Array.from(grouped.values()).map((row) => ({
      ...row,
      attempts: [...row.attempts].sort(
        (a, b) =>
          (EXAM_STEP_ORDER[a.step] ?? 9) - (EXAM_STEP_ORDER[b.step] ?? 9) ||
          (a.attempt || 0) - (b.attempt || 0),
      ),
    }));
  }, [filteredAttempts, items]);

  const filteredExams = useMemo(() => {
    const filtered = examSets.filter(
      (exam) => examFilter === "all" || exam.status === examFilter,
    );
    return [...filtered].sort(
      (a, b) =>
        (EXAM_KIND_ORDER[a.kind] ?? 2) - (EXAM_KIND_ORDER[b.kind] ?? 2) ||
        String(a.roleLabel || "").localeCompare(String(b.roleLabel || "")) ||
        b.version - a.version,
    );
  }, [examSets, examFilter]);

  const groupedExams = useMemo(() => {
    const groups = new Map();
    for (const exam of filteredExams) {
      const kind = exam.type || exam.kind || "role";
      if (!groups.has(kind)) groups.set(kind, []);
      groups.get(kind).push(exam);
    }
    return ["general", "iq", "role"]
      .filter((kind) => groups.has(kind))
      .map((kind) => ({
        kind,
        label: EXAM_KIND_LABELS[kind],
        exams: groups.get(kind),
      }));
  }, [filteredExams]);

  const summary = [
    { label: "Attempts", value: counts.total, hint: "Started or submitted" },
    {
      label: "In progress",
      value: counts.inProgress,
      hint: "Timer running or paused",
    },
    {
      label: "Needs review",
      value: counts.needsReview,
      hint: "Submitted, not yet reviewed",
    },
    { label: "Passed", value: counts.passed, hint: "Passing score reached" },
  ];

  const setAttemptParam = (attemptId) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("tab", "attempts");
        next.set("attempt", attemptId);
        return next;
      },
      { replace: true },
    );
  };

  const setActiveTab = (tab) => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("attempt");
        if (tab === "attempts") next.set("tab", "attempts");
        else next.delete("tab");
        return next;
      },
      { replace: true },
    );
  };

  const clearAttemptParam = () => {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("attempt");
        return next;
      },
      { replace: true },
    );
  };

  const restoreFocus = () => {
    const matchingRow =
      triggerRef.current && document.contains(triggerRef.current)
        ? triggerRef.current
        : Array.from(document.querySelectorAll("[data-attempt-id]")).find(
            (node) => node.dataset.attemptId === attemptParam,
          );
    const target =
      matchingRow || document.querySelector(".exam-page__search input");
    target?.focus?.({ preventScroll: true });
  };

  const openExamChoice = (event, row) => {
    choiceTriggerRef.current = event.currentTarget;
    setChoiceRow(row);
  };

  const closeExamChoice = () => {
    if (choiceDialogRef.current?.open) choiceDialogRef.current.close();
    else setChoiceRow(null);
  };

  const onExamChoiceClose = () => {
    setChoiceRow(null);
    choiceTriggerRef.current?.focus?.({ preventScroll: true });
  };

  const chooseExamAttempt = (event, attemptId) => {
    triggerRef.current = choiceTriggerRef.current;
    if (choiceDialogRef.current?.open) choiceDialogRef.current.close();
    setChoiceRow(null);
    setAttemptParam(attemptId);
  };

  const closeReview = () => {
    if (dialogRef.current?.open) dialogRef.current.close();
    else {
      clearAttemptParam();
      restoreFocus();
    }
  };

  const onDialogClose = () => {
    clearAttemptParam();
    restoreFocus();
  };

  const clearFilters = () => {
    setQuery("");
    setResultFilter("All");
  };

  const reloadExams = () => setReloadKey((key) => key + 1);

  const startNewVersion = async (exam) => {
    const { isConfirmed } = await Swal.fire({
      icon: "question",
      title: "Create a new draft version",
      text: `Copy ${exam.title} v${exam.version} into a new editable draft? The active version shown to applicants stays the same until you publish and set a new active version.`,
      showCancelButton: true,
      confirmButtonText: "Create draft",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });
    if (!isConfirmed) return;

    setExamBusy(exam.id);
    try {
      const created = await api.newExamVersion(exam.id);
      notify(
        "success",
        "Draft version created",
        `Editing ${created.title} v${created.version}.`,
      );
      navigate(`/admin/exams/${created.id}/edit`);
    } catch (requestError) {
      notify("error", "Could not create a new version", requestError.message);
      setExamBusy("");
    }
  };

  const activateExam = async (exam) => {
    const { isConfirmed } = await Swal.fire({
      icon: "question",
      title: "Set active version",
      text: `Make ${exam.title} v${exam.version} the version applicants will take? Applicants who already started an exam keep their pinned version.`,
      showCancelButton: true,
      confirmButtonText: "Set active",
      cancelButtonText: "Cancel",
      reverseButtons: true,
    });
    if (!isConfirmed) return;

    setExamBusy(exam.id);
    try {
      const data = await api.activateExam(exam.id);
      notify(
        "success",
        "Active version updated",
        data.message || `${exam.title} v${exam.version} is now active.`,
      );
      reloadExams();
    } catch (requestError) {
      notify("error", "Could not set active version", requestError.message);
    } finally {
      setExamBusy("");
    }
  };

  const removeExam = async (exam) => {
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      title: "Delete exam",
      text: `Delete ${exam.title} v${exam.version}? This cannot be undone.`,
      showCancelButton: true,
      confirmButtonText: "Delete exam",
      cancelButtonText: "Cancel",
      reverseButtons: true,
      focusCancel: true,
    });
    if (!isConfirmed) return;

    setExamBusy(exam.id);
    try {
      await api.deleteExam(exam.id);
      notify(
        "success",
        "Exam deleted",
        `${exam.title} v${exam.version} was removed.`,
      );
      reloadExams();
    } catch (requestError) {
      notify("error", "Could not delete exam", requestError.message);
    } finally {
      setExamBusy("");
    }
  };

  const grantRetake = async () => {
    if (!detail?.canGrantRetake) return;
    setDetailBusy(true);
    setDetailNotice(null);
    try {
      const data = await api.grantExamRetake(detail.id);
      const updated = await api.getExamReview(detail.id);
      setDetail(updated);
      setDetailNotice({ kind: "success", text: data.message });
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setDetailNotice({ kind: "error", text: requestError.message });
    } finally {
      setDetailBusy(false);
    }
  };

  const approveRoleExam = async () => {
    if (!detail?.canApproveRoleExam) return;
    setDetailBusy(true);
    setDetailNotice(null);
    try {
      const data = await api.allowRoleExam(detail.applicationId);
      const updated = await api.getExamReview(detail.id);
      setDetail(updated);
      setDetailNotice({ kind: "success", text: data.message });
      setReloadKey((key) => key + 1);
    } catch (requestError) {
      setDetailNotice({ kind: "error", text: requestError.message });
    } finally {
      setDetailBusy(false);
    }
  };

  const submitted = Boolean(detail?.submittedAt);
  const stats = answerStats(detail);
  const percent =
    submitted && detail.total
      ? Math.round((detail.score / detail.total) * 100)
      : 0;
  const passingMark = detail?.total
    ? Math.ceil((detail.total * detail.passingPercent) / 100)
    : 0;
  const questionCount = detail?.questions?.length || 0;

  return (
    <div className="exam-page mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <div className="exam-page__head">
        <div className="exam-page__heading">
          <h1 className="text-2xl sm:text-3xl font-extrabold uppercase text-brand">
            Exams
          </h1>
          <p className="exam-page__subtitle">
            Build the exam for each role, review every attempt, score and answer
            sheet. Correct answers stay on the server until a staff member opens
            a review.
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-(--space-8)">
          {settings && (
            <div className="exam-page__settings" aria-label="Exam settings">
              <span>Version {settings.version}</span>
              <span>{settings.passingPercent}% to pass</span>
              <span>{settings.durationMinutes}-minute time limit</span>
            </div>
          )}
          {activeTab === "exams" && (
            <div className="exam-page__actions">
              <button
                type="button"
                className={primaryButtonClass}
                onClick={() => setCreateOpen(true)}
              >
                <LuPlus aria-hidden="true" /> Create exam
              </button>
              <button
                type="button"
                className={reviewButtonClass}
                onClick={() => setImportOpen(true)}
              >
                <LuFileJson aria-hidden="true" /> Import exam
              </button>
            </div>
          )}
        </div>
      </div>

      <nav className="exam-tabs" aria-label="Exam page sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "attempts"}
          className={activeTab === "attempts" ? "is-active" : ""}
          onClick={() => setActiveTab("attempts")}
        >
          Attempts
          {loadState === "ready" && <span>{counts.total}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "exams"}
          className={activeTab === "exams" ? "is-active" : ""}
          onClick={() => setActiveTab("exams")}
        >
          Exams
          {examSetsState === "ready" && <span>{examSets.length}</span>}
        </button>
      </nav>

      {activeTab === "exams" && (
        <section
          aria-labelledby="exam-sets-heading"
          className="exam-page__sets"
        >
          <div className="exam-page__toolbar">
            <div className="exam-page__toolbar-head">
              <h2 id="exam-sets-heading">Exam library</h2>
              <p className="exam-page__count">
                {examSetsState === "ready"
                  ? `${filteredExams.length} of ${examSets.length} exam${examSets.length === 1 ? "" : "s"}`
                  : ""}
              </p>
            </div>
            {examSetsState === "ready" && examSets.length > 0 && (
              <div className="exam-page__filters">
                <select
                  aria-label="Filter role exams by status"
                  value={examFilter}
                  onChange={(event) => setExamFilter(event.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="draft">Drafts</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            )}
          </div>

          {examSetsState === "loading" && (
            <SkeletonList framed rows={2} label="Loading role exams..." />
          )}

          {examSetsState === "error" && (
            <div className="rounded-md border border-border bg-surface p-(--space-24)">
              <p className="text-sm text-danger">
                We could not load role exams. {examSetsError}
              </p>
              <button
                type="button"
                className={`mt-(--space-14) ${reviewButtonClass}`}
                onClick={reloadExams}
              >
                <LuRefreshCw aria-hidden="true" /> Retry
              </button>
            </div>
          )}

          {examSetsState === "ready" && examSets.length === 0 && (
            <div className="rounded-md border border-border bg-surface p-(--space-24)">
              <p className="text-sm text-ink">
                No role exams yet. Use Create exam to pick a role and add its
                questions.
              </p>
            </div>
          )}

          {examSetsState === "ready" &&
            examSets.length > 0 &&
            filteredExams.length === 0 && (
              <div className="rounded-md border border-border bg-surface p-(--space-24)">
                <p className="text-sm text-ink">
                  No exams match this filter.
                </p>
                <button
                  type="button"
                  className={`mt-(--space-14) ${reviewButtonClass}`}
                  onClick={() => setExamFilter("all")}
                >
                  Show all statuses
                </button>
              </div>
            )}

          {examSetsState === "ready" && filteredExams.length > 0 && (
            <div className="exam-library">
              {groupedExams.map((group) => (
                <section
                  key={group.type || group.kind}
                  className="exam-library__section"
                  aria-labelledby={`exam-${group.type || group.kind}-heading`}
                >
                  <div className="exam-library__head">
                    <h3 id={`exam-${group.type || group.kind}-heading`}>
                      {group.label}
                    </h3>
                    <p>
                      {group.exams.length} exam
                      {group.exams.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="exam-admin-table-wrap">
                    <table className="exam-admin-table exam-admin-table--exams">
                      <thead>
                        <tr>
                          <th scope="col">
                            {(group.type || group.kind) === "role"
                              ? "Role"
                              : "Title"}
                          </th>
                          <th scope="col">Type</th>
                          <th scope="col">Title</th>
                          <th scope="col">Version</th>
                          <th scope="col">Questions</th>
                          <th scope="col">Status</th>
                          <th scope="col" className="exam-admin-table__action">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.exams.map((exam) => {
                          const isDraft = exam.status === "draft";
                          const canDelete = isDraft || canManageExams;
                          const deleteBlocked = !isDraft && exam.inUse;
                          return (
                            <tr key={exam.id}>
                              <td
                                data-label={
                                  (group.type || group.kind) === "role"
                                    ? "Role"
                                    : "Exam"
                                }
                                className="exam-admin-table__applicant"
                              >
                                <span className="block font-bold text-ink">
                                  {(group.type || group.kind) === "role"
                                    ? exam.roleLabel
                                    : exam.title}
                                </span>
                                {(group.type || group.kind) === "role" && (
                                  <span className="block text-sm text-muted">
                                    {exam.roleKey}
                                  </span>
                                )}
                              </td>
                              <td data-label="Type">
                                <span className="status status--info">
                                  {(exam.type || exam.kind) === "general"
                                    ? "General exam"
                                    : (exam.type || exam.kind) === "iq"
                                      ? "IQ exam"
                                      : `Role-based exam${exam.role ? ` (${exam.role})` : ""}`}
                                </span>
                              </td>
                              <td data-label="Title">
                                <span className="exam-admin-table__meta">
                                  <strong>{exam.title}</strong>
                                  <span>
                                    {exam.passingPercent}% pass :{" "}
                                    {exam.durationMinutes} min
                                  </span>
                                  <span>
                                    Updated{" "}
                                    {formatDate(
                                      exam.updatedAt || exam.createdAt,
                                    )}
                                  </span>
                                </span>
                              </td>
                              <td data-label="Version">v{exam.version}</td>
                              <td data-label="Questions">
                                {exam.questionCount} / 50
                              </td>
                              <td data-label="Status">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`status ${statusClassOf(exam.status)}`}
                                  >
                                    {examStatusLabel(exam.status)}
                                  </span>
                                  {exam.isActive && (
                                    <span className="status status--success">
                                      Active for applicants
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="exam-admin-table__action">
                                <div className="exam-admin-table__actions">
                                  <Link
                                    to={
                                      isDraft
                                        ? `/admin/exams/${exam.id}/edit`
                                        : `/admin/exams/${exam.id}/review`
                                    }
                                    className={reviewButtonClass}
                                  >
                                    {isDraft ? "Edit draft" : "View"}
                                  </Link>
                                  {!isDraft &&
                                    exam.status === "published" &&
                                    !exam.isActive && (
                                      <button
                                        type="button"
                                        className={reviewButtonClass}
                                        onClick={() => activateExam(exam)}
                                        disabled={examBusy === exam.id}
                                        aria-label={`Set ${exam.title} v${exam.version} as the active exam for applicants`}
                                      >
                                        {examBusy === exam.id
                                          ? "Saving..."
                                          : "Set active"}
                                      </button>
                                    )}
                                  {!isDraft &&
                                    (exam.roleDraftId ? (
                                      <Link
                                        to={`/admin/exams/${exam.roleDraftId}/edit`}
                                        className={reviewButtonClass}
                                        title="A draft for this exam is already open."
                                      >
                                        Open draft
                                      </Link>
                                    ) : (
                                      <button
                                        type="button"
                                        className={reviewButtonClass}
                                        onClick={() => startNewVersion(exam)}
                                        disabled={examBusy === exam.id}
                                        aria-label={`Create a new draft version of ${exam.title} v${exam.version}`}
                                      >
                                        {examBusy === exam.id
                                          ? "Creating..."
                                          : "New version"}
                                      </button>
                                    ))}
                                  {canDelete && (
                                    <button
                                      type="button"
                                      className={dangerButtonClass}
                                      onClick={() => removeExam(exam)}
                                      disabled={
                                        examBusy === exam.id || deleteBlocked
                                      }
                                      title={
                                        deleteBlocked
                                          ? "Linked to applicant records; keep it for review history."
                                          : "Delete this exam"
                                      }
                                      aria-label={`Delete ${exam.title} v${exam.version}`}
                                    >
                                      <FaTrash aria-hidden="true" />{" "}
                                      {examBusy === exam.id
                                        ? "Deleting..."
                                        : "Delete"}
                                    </button>
                                  )}
                                </div>
                                {deleteBlocked && (
                                  <p className="exam-admin-table__blocked">
                                    Cannot delete: linked to applicant records.
                                  </p>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>
      )}

      <ExamCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(exam) => {
          setCreateOpen(false);
          navigate(`/admin/exams/${exam.id}/edit`);
        }}
        onOpenDraft={(examId) => {
          setCreateOpen(false);
          navigate(`/admin/exams/${examId}/edit`);
        }}
      />

      <ExamImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={(exam) => {
          setImportOpen(false);
          setReloadKey((key) => key + 1);
          notify(
            "success",
            "Exam imported",
            `${exam.title} is ready to review.`,
          );
          navigate(`/admin/exams/${exam.id}/edit`);
        }}
        onOpenDraft={(examId) => {
          setImportOpen(false);
          navigate(`/admin/exams/${examId}/edit`);
        }}
      />

      {activeTab === "attempts" && (
        <>
          <section aria-label="Exam summary" className="exam-page__stats">
            {summary.map((item) => (
              <div key={item.label} className="exam-page__stat">
                <p className="exam-page__stat-label">{item.label}</p>
                <p className="exam-page__stat-value">{item.value}</p>
                <p className="exam-page__stat-hint">{item.hint}</p>
              </div>
            ))}
          </section>

          {loadState === "error" && (
            <div
              role="alert"
              className="mb-(--space-16) flex flex-wrap items-center gap-(--space-16)"
            >
              <p className="text-sm text-danger">
                We could not load exams. {loadError} Please try again.
              </p>
              <button
                type="button"
                className={reviewButtonClass}
                onClick={() => setReloadKey((key) => key + 1)}
              >
                <LuRefreshCw aria-hidden="true" /> Retry
              </button>
            </div>
          )}

          <section aria-labelledby="exam-attempts-heading">
            <div className="exam-page__toolbar">
              <div className="exam-page__toolbar-head">
                <h2 id="exam-attempts-heading">Attempts / results</h2>
                <p className="exam-page__count">
                  {filtered.length} applicant{filtered.length === 1 ? "" : "s"}{" "}
                  · {filteredAttempts.length} matching attempts on this page ({items.length} loaded of {attemptTotal})
                </p>
              </div>
              <div className="exam-page__filters">
                <div className="exam-page__search">
                  <LuSearch
                    size={18}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-(--space-14) top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search applicant or role"
                    aria-label="Search applicant or role"
                  />
                </div>
                <select
                  aria-label="Filter by result"
                  value={resultFilter}
                  onChange={(event) => setResultFilter(event.target.value)}
                >
                  {resultOptions.map((option) => (
                    <option key={option} value={option}>
                      {option === "All" ? "All results" : option}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadState === "loading" && (
              <SkeletonList framed rows={4} label="Loading exam attempts..." />
            )}

            {loadState === "ready" && filtered.length === 0 && (
              <div className="rounded-md border border-border bg-surface p-(--space-24)">
                <p className="text-sm text-ink">
                  {items.length
                    ? "No attempts match these filters."
                    : "No exam attempts yet. Attempts appear here after an applicant starts or submits an exam."}
                </p>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className={`mt-(--space-14) ${reviewButtonClass}`}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}

            {loadState === "ready" && filtered.length > 0 && (
              <div className="exam-admin-table-wrap">
                <table className="exam-admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Applicant</th>
                      <th scope="col">Exams</th>
                      <th scope="col">Total attempts</th>
                      <th scope="col">Submitted</th>
                      <th scope="col" className="exam-admin-table__action">
                        Review
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => {
                      return (
                        <tr
                          key={row.key}
                          className={
                            row.attempts.some(
                              (item) => attemptParam === item.id,
                            )
                              ? "is-selected"
                              : ""
                          }
                        >
                          <td
                            data-label="Applicant"
                            className="exam-admin-table__applicant"
                          >
                            <span className="flex items-center gap-(--space-14)">
                              <span
                                aria-hidden="true"
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-(--radius-pill) bg-info-bg text-xs font-extrabold text-info"
                              >
                                {initialsOf(row.applicant)}
                              </span>
                              <span className="min-w-0">
                                <span className="block font-bold text-ink">
                                  {row.applicant}
                                </span>
                                <span className="block text-sm text-muted">
                                  {row.position}
                                </span>
                              </span>
                            </span>
                          </td>
                          <td data-label="Exams">
                            <div className="exam-applicant-row__list">
                              {row.attempts.map((item) => (
                                <span
                                  key={item.id}
                                  className="status status--info"
                                >
                                  {examTakeLabel(item)}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td
                            data-label="Total attempts"
                            className="exam-admin-table__attempt-count"
                          >
                            {row.attempts.length}{" "}
                            {row.attempts.length === 1 ? "attempt" : "attempts"}
                          </td>
                          <td
                            data-label="Submitted"
                            className="exam-admin-table__date"
                          >
                            <div className="exam-applicant-row__list">
                              {row.attempts.map((item) => (
                                <span key={item.id}>
                                  {formatDateTime(item.submittedAt)}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td
                            className="exam-admin-table__action exam-attempt-table__action"
                            data-label="Review"
                          >
                            <div className="exam-admin-table__actions">
                              <button
                                type="button"
                                className={reviewButtonClass}
                                onClick={(event) => openExamChoice(event, row)}
                                aria-label={`Choose an exam to review for ${row.applicant}`}
                                disabled={row.attempts.length === 0}
                              >
                                Review exams
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {loadState === "ready" && attemptPages > 1 && (
              <nav aria-label="Exam attempt pages" className="flex items-center justify-between gap-3 py-(--space-16)">
                <span className="text-sm text-muted">Page {attemptPage} of {attemptPages} · {attemptTotal} attempts total</span>
                <div className="flex gap-2">
                  <button type="button" className={reviewButtonClass} onClick={() => setAttemptPage((current) => Math.max(1, current - 1))} disabled={attemptPage <= 1}>Previous</button>
                  <button type="button" className={reviewButtonClass} onClick={() => setAttemptPage((current) => Math.min(attemptPages, current + 1))} disabled={attemptPage >= attemptPages}>Next</button>
                </div>
              </nav>
            )}
          </section>
        </>
      )}

      {choiceRow && (
        <dialog
          ref={choiceDialogRef}
          className="admin-modal exam-choice-modal"
          aria-labelledby="exam-choice-title"
          onClose={onExamChoiceClose}
        >
          <div className="admin-modal__head">
            <div>
              <p className="text-xs font-bold uppercase text-muted">
                Exam selection
              </p>
              <h2 id="exam-choice-title">Choose an exam to review</h2>
              <p className="admin-modal__intro">
                {choiceRow.applicant} · {choiceRow.position}
              </p>
            </div>
            <button
              type="button"
              className="admin-modal__close"
              onClick={closeExamChoice}
              aria-label="Close exam selection"
              autoFocus
            >
              <LuX aria-hidden="true" />
            </button>
          </div>
          <div className="exam-choice-modal__options" role="list">
            {choiceRow.attempts.map((item) => {
              const outcome = outcomeOf(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="listitem"
                  className="exam-choice-modal__option"
                  onClick={(event) => chooseExamAttempt(event, item.id)}
                >
                  <span>
                    <strong>{examTakeLabel(item)}</strong>
                    <span className="text-sm text-muted">
                      {item.submittedAt
                        ? `${item.score}/${item.total} · ${Math.round((item.score / item.total) * 100)}%`
                        : "Not submitted"}
                    </span>
                  </span>
                  <span className={`status ${outcomeClass(outcome)}`}>
                    {outcome}
                  </span>
                </button>
              );
            })}
          </div>
        </dialog>
      )}

      {attemptParam && (
        <dialog
          ref={dialogRef}
          className="admin-modal exam-review-modal"
          aria-labelledby="exam-review-title"
          onClose={onDialogClose}
        >
          <div className="admin-modal__head exam-review-modal__head">
            <div>
              <p className="text-xs font-bold uppercase text-muted">
                Exam review
              </p>
              <h2 id="exam-review-title">Review exam</h2>
              <p className="admin-modal__intro">
                {detail
                  ? `${detail.applicant} · ${detail.position} · ${detail.stepLabel || "Exam"} · ${detail.setKey} v${detail.setVersion}`
                  : "Loading attempt..."}
              </p>
            </div>
            <button
              type="button"
              className="admin-modal__close"
              onClick={closeReview}
              aria-label="Close exam review"
              autoFocus
            >
              <LuX aria-hidden="true" />
            </button>

            {detailState === "ready" && detail && (
              <>
                <div className="exam-review-modal__summary">
                  <span className={`status ${outcomeClass(outcomeOf(detail))}`}>
                    {outcomeOf(detail)}
                  </span>
                  {submitted ? (
                    <>
                      <p>
                        <strong>
                          {detail.score}/{detail.total}
                        </strong>{" "}
                        · {percent}% correct
                      </p>
                      <p className="text-muted">
                        Attempt {detail.attempt} of 2 · submitted{" "}
                        {formatDateTime(detail.submittedAt)}
                        {detail.late ? " · after the time limit" : ""}
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        <strong>In progress</strong>
                      </p>
                      <p className="text-muted">
                        Attempt {detail.attempt} of 2 · started{" "}
                        {formatDateTime(detail.startedAt)}
                      </p>
                    </>
                  )}
                </div>
                <div
                  className="exam-review-modal__tabs"
                  role="group"
                  aria-label="Exam review sections"
                >
                  <button
                    type="button"
                    className={`exam-review-modal__tab${view === "overview" ? " is-active" : ""}`}
                    aria-pressed={view === "overview"}
                    onClick={() => setView("overview")}
                  >
                    Overview
                  </button>
                  <button
                    type="button"
                    className={`exam-review-modal__tab${view === "answers" ? " is-active" : ""}`}
                    aria-pressed={view === "answers"}
                    onClick={() => setView("answers")}
                  >
                    Answer sheet ({questionCount})
                  </button>
                </div>
              </>
            )}
          </div>

          <div
            className={`exam-review-modal__body${view === "overview" ? " exam-review-modal__overview" : ""}`}
          >
            {detailState === "loading" && (
              <SkeletonList framed rows={5} label="Loading exam details..." />
            )}

            {detailState === "error" && (
              <div role="alert">
                <h3 className="exam-detail-card__label">Exam details</h3>
                <p className="text-sm text-danger">
                  We could not load this attempt. {detailError}
                </p>
                <button
                  type="button"
                  className={`mt-(--space-16) ${reviewButtonClass}`}
                  onClick={() => setDetailReloadKey((key) => key + 1)}
                >
                  <LuRefreshCw aria-hidden="true" /> Retry
                </button>
              </div>
            )}

            {detailState === "ready" && detail && view === "overview" && (
              <>
                <section className="exam-review-modal__section">
                  <h3 className="exam-detail-card__label">Score</h3>
                  {submitted ? (
                    <>
                      <p className="exam-detail-card__percent">{percent}%</p>
                      <p className="text-sm font-bold text-ink">
                        {detail.score} of {detail.total} correct
                      </p>
                      <p className="text-sm text-muted">
                        Passing mark: {passingMark} of {detail.total} (
                        {detail.passingPercent}%)
                      </p>
                      <div
                        className="exam-detail-card__meter"
                        role="img"
                        aria-label={`${percent}% of questions correct`}
                      >
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      <p className="mt-(--space-14) text-sm text-muted">
                        {stats.correct} correct · {stats.wrong} wrong ·{" "}
                        {stats.blank} unanswered
                      </p>
                      {detail.passed ? (
                        <LuCircleCheck
                          size={28}
                          className="mt-(--space-14) text-success"
                          aria-label="Passed"
                        />
                      ) : (
                        <LuCircleAlert
                          size={28}
                          className="mt-(--space-14) text-danger"
                          aria-label="Not passed"
                        />
                      )}
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-bold text-ink">
                        Not submitted yet
                      </p>
                      <p className="mt-(--space-8) text-sm text-muted">
                        Scores appear after the applicant submits this attempt.
                      </p>
                    </>
                  )}
                </section>

                <section className="exam-review-modal__section">
                  <h3 className="exam-detail-card__label">Attempt details</h3>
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
                      <dd>
                        {submitted
                          ? formatDateTime(detail.submittedAt)
                          : "Not submitted"}
                      </dd>
                    </div>
                    <div>
                      <dt>Time used</dt>
                      <dd>
                        <LuClock size={16} aria-hidden="true" />
                        {submitted
                          ? `${minutesBetween(detail.startedAt, detail.submittedAt)}${detail.late ? " · after the time limit" : ""}`
                          : "In progress"}
                      </dd>
                    </div>
                    <div>
                      <dt>Question set</dt>
                      <dd>
                        {detail.setKey} · v{detail.setVersion}
                      </dd>
                    </div>
                    <div>
                      <dt>Reviewed</dt>
                      <dd>
                        {detail.reviewedAt
                          ? `${formatDate(detail.reviewedAt)}${detail.reviewedByName ? ` · ${detail.reviewedByName}` : ""}`
                          : "Needs review"}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="exam-review-modal__section">
                  <h3 className="exam-detail-card__label">Review</h3>
                  <p className="text-sm text-muted">
                    Application: {detail.applicationStatus}
                  </p>
                  {detail.secondChance && (
                    <p className="mt-(--space-8) text-sm text-muted">
                      Second chance granted by {detail.secondChance.byName} on{" "}
                      {formatDate(detail.secondChance.at)}.
                    </p>
                  )}
                  {detail.reviewNote && (
                    <p className="mt-(--space-8) text-sm text-muted">
                      Review note: {detail.reviewNote}
                    </p>
                  )}
                  {detailNotice && (
                    <p
                      role={detailNotice.kind === "error" ? "alert" : "status"}
                      className={`mt-(--space-8) text-sm ${detailNotice.kind === "error" ? "text-danger" : "text-success"}`}
                    >
                      {detailNotice.text}
                    </p>
                  )}
                  <div className="exam-review-modal__section-actions">
                    <button
                      type="button"
                      className={reviewButtonClass}
                      onClick={() => setView("answers")}
                    >
                      <LuBookOpen aria-hidden="true" /> Answer sheet
                    </button>
                    <Link
                      to={`/admin/applications/${detail.applicationId}`}
                      className={reviewButtonClass}
                    >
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
                        {detailBusy ? "Granting..." : "Grant second chance"}
                      </button>
                    )}
                    {detail.step === "iq" &&
                      detail.roleExamAccess?.status === "pending_review" && (
                        <p className="exam-review-modal__approval-note">
                          General and IQ are submitted. HR has the final say on
                          whether this applicant can take the Role-based exam.
                        </p>
                      )}
                    {detail.step === "iq" &&
                      detail.roleExamAccess?.status === "approved" && (
                        <p className="exam-review-modal__approval-note">
                          Role-based exam unlocked
                          {detail.roleExamAccess.at
                            ? ` ${formatDateTime(detail.roleExamAccess.at)}`
                            : ""}
                          {detail.roleExamAccess.byName
                            ? ` by ${detail.roleExamAccess.byName}`
                            : ""}
                          .
                        </p>
                      )}
                    {detail.canApproveRoleExam && (
                      <button
                        type="button"
                        className={primaryButtonClass}
                        onClick={approveRoleExam}
                        disabled={detailBusy}
                      >
                        <LuClipboardCheck size={16} aria-hidden="true" />
                        {detailBusy
                          ? "Approving..."
                          : "Approve Role-based exam"}
                      </button>
                    )}
                  </div>
                </section>
              </>
            )}

            {detailState === "ready" && detail && view === "answers" && (
              <>
                <p className="exam-review-modal__note">
                  <span>
                    {stats.correct} correct · {stats.wrong} wrong ·{" "}
                    {stats.blank} unanswered
                  </span>
                  <span>Answer outcomes are shown to HR only.</span>
                </p>
                <ol className="exam-admin-answers">
                  {detail.questions.map((question, index) => {
                    const unanswered = question.selected < 0;
                    const correct =
                      !unanswered && question.selected === question.answer;
                    const selectedAnswer = unanswered
                      ? "— (No answer)"
                      : `${String.fromCharCode(65 + question.selected)} (${chosenLabel(question)})`;
                    return (
                      <li
                        key={question.id || index}
                        className={`exam-admin-answer ${unanswered ? "is-unanswered" : correct ? "is-correct" : "is-wrong"}`}
                      >
                        <p className="exam-admin-answer__question">
                          <span className="exam-admin-answer__number">
                            {index + 1}.
                          </span>{" "}
                          {question.prompt}
                        </p>
                        <p className="exam-admin-answer__choice">
                          <span aria-hidden="true"></span>
                          {selectedAnswer}
                        </p>
                        <span
                          className={`exam-admin-answer__result ${unanswered ? "is-unanswered" : correct ? "is-correct" : "is-wrong"}`}
                        >
                          <span aria-hidden="true"></span>
                          {correct ? (
                            <>
                              <LuCircleCheck aria-hidden="true" /> Correct
                            </>
                          ) : (
                            <>
                              <LuX aria-hidden="true" />
                              {unanswered ? "Unanswered" : "Wrong"}
                            </>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </div>

          <div className="admin-modal__actions exam-review-modal__actions">
            <button
              type="button"
              className="admin-modal__btn admin-modal__btn--ghost"
              onClick={closeReview}
            >
              Close review
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
};
