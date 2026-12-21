import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api.js";
import { notify } from "../../utils/notify.js";
import {
  IoIosArrowBack,
  IoIosArrowForward,
  IoIosMail,
  IoIosPhonePortrait,
  IoIosTime,
  IoIosDocument,
  IoIosDownload,
  IoIosBusiness,
  IoIosMegaphone,
  IoIosCheckmarkCircle,
  IoIosEye,
  IoIosLock,
} from "react-icons/io";
import {
  ApplicationTimeline,
  badgeForStatus,
  nextApplicationStage,
} from "./ApplicationTimeline";
import { ApplicantCredentials } from "./ApplicantCredentials";
import { ApplicationRemarks } from "../pages/AdminApplications.jsx";
import { useSession } from "../../layout/SessionGuard.jsx";
import { isManager } from "../../utils/roles.js";
import "../admin-modal.css";

const extensionOf = (name) =>
  String(name || "")
    .split(".")
    .pop()
    .toLowerCase();

const kindOf = (name) => {
  const extension = extensionOf(name);
  if (extension === "pdf") return "pdf";
  if (["jpg", "jpeg", "png", "webp"].includes(extension)) return "image";
  return "file";
};

const fieldClass =
  "w-full min-h-11 px-(--space-14) text-sm border border-(--field-border) rounded-(--radius-sm) bg-(--surface) text-(--ink) outline-none focus-visible:outline-3 focus-visible:outline-(--brand) focus-visible:outline-offset-2 disabled:opacity-50";

const initialsOf = (name) =>
  String(name)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Manila",
      }).format(new Date(value))
    : "—";

const examOutcome = (item) => {
  if (!item?.submittedAt) return "In progress";
  if (item.passed) return "Passed";
  if (item.secondChanceGranted) return "Retake granted";
  return "Not passed";
};

const examOutcomeClass = (outcome) =>
  ({
    "In progress": "status--info",
    Passed: "status--success",
    "Not passed": "status--danger",
    "Retake granted": "status--warning",
  })[outcome] || "";

const nameOf = (application) =>
  application?.name ||
  `${application?.firstName || ""} ${application?.lastName || ""}`.trim();

const backLinkClass =
  "inline-flex min-h-11 items-center gap-2 text-sm font-bold text-(--brand) underline underline-offset-4 hover:text-(--brand-deep)";

const primaryButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 px-(--space-16) rounded-(--radius-pill) bg-(--brand) text-(--on-brand) text-xs font-bold uppercase tracking-wide hover:bg-(--brand-deep) disabled:opacity-50 disabled:cursor-not-allowed";

const ghostButtonClass =
  "inline-flex min-h-11 items-center justify-center gap-2 px-(--space-16) rounded-(--radius-pill) border border-(--brand) text-(--brand) text-xs font-bold uppercase tracking-wide hover:bg-(--info-bg) disabled:opacity-50 disabled:cursor-not-allowed";

const Profile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSession();
  const canReviewExams = isManager(user);
  const [application, setApplication] = useState(null);
  const [applicant, setApplicant] = useState(null);
  const [credentialsLoading, setCredentialsLoading] = useState(false);
  const [loadState, setLoadState] = useState("loading");
  const [message, setMessage] = useState("");
  const [credentialReview, setCredentialReview] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");

  const [statusNote, setStatusNote] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [reapplicationBusy, setReapplicationBusy] = useState(false);
  const [reapplicationError, setReapplicationError] = useState("");
  const [rejectNote, setRejectNote] = useState("");
  const [rejectBusy, setRejectBusy] = useState(false);
  const [rejectError, setRejectError] = useState("");
  const rejectDialogRef = useRef(null);
  const rejectTriggerRef = useRef(null);

  const [activeDocumentKey, setActiveDocumentKey] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [documentBusy, setDocumentBusy] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const documentUrlRef = useRef("");
  const documentsDialogRef = useRef(null);
  const documentsTriggerRef = useRef(null);

  const documents = useMemo(() => {
    if (!application?._id) return [];
    const list = [];
    if (application.resume) {
      list.push({
        key: "resume",
        name: application.resumeName || "Résumé",
        kind: kindOf(application.resumeName || application.resume),
        preview: () => api.previewResume(application._id),
        download: () => api.downloadResume(application._id),
      });
    }
    (application.additionalFiles || []).forEach((filename, index) => {
      const name =
        application.additionalFileNames?.[index] || `Attachment ${index + 1}`;
      list.push({
        key: `file-${index}`,
        name,
        kind: kindOf(name),
        preview: () => api.previewAttachment(application._id, index),
        download: () => api.downloadAttachment(application._id, index),
      });
    });
    return list;
  }, [application]);

  const activeDocument =
    documents.find((item) => item.key === activeDocumentKey) || null;

  const credentialsApproved = credentialReview?.status === "approved";
  const examAllowed = Boolean(credentialReview?.examAllowed);
  const stage1Allowed = Boolean(credentialReview?.stage1Allowed);
  const roleExamAccess = credentialReview?.roleExamAccess || 'locked';
  const generalStep = (credentialReview?.steps || []).find((s) => s.key === 'general');
  const iqStep = (credentialReview?.steps || []).find((s) => s.key === 'iq');
  const roleStep = (credentialReview?.steps || []).find((s) => s.key === 'role');
  const generalIqDone = ['submitted', 'passed', 'failed'].includes(generalStep?.status) && ['submitted', 'passed', 'failed'].includes(iqStep?.status);
  const roleUnlocked = ['ready', 'in_progress', 'submitted', 'passed', 'failed'].includes(roleStep?.status) || roleExamAccess === 'approved';

  const revokeDocumentUrl = () => {
    if (documentUrlRef.current) {
      URL.revokeObjectURL(documentUrlRef.current);
      documentUrlRef.current = "";
    }
    setDocumentUrl("");
  };

  useEffect(() => {
    if (!activeDocumentKey || !documentsDialogRef.current?.open)
      return undefined;
    let active = true;
    revokeDocumentUrl();
    setDocumentError("");
    setDocumentBusy(true);
    const chosen = documents.find((item) => item.key === activeDocumentKey);
    if (!chosen) {
      setDocumentBusy(false);
      return undefined;
    }
    chosen
      .preview()
      .then((blob) => {
        if (!active) return;
        const url = URL.createObjectURL(blob);
        documentUrlRef.current = url;
        setDocumentUrl(url);
      })
      .catch((requestError) => {
        if (active) setDocumentError(requestError.message);
      })
      .finally(() => {
        if (active) setDocumentBusy(false);
      });
    return () => {
      active = false;
    };
  }, [activeDocumentKey, documents]);

  const refreshReviewData = async (applicationId) => {
    const credentials = await api.getCredentialsReview(applicationId);
    const examAttempts = canReviewExams
      ? await api.getExamAttempts(applicationId)
      : [];
    setCredentialReview(credentials);
    setAttempts(examAttempts);
  };

  useEffect(() => {
    if (!id) {
      setLoadState("error");
      return undefined;
    }
    let active = true;
    const loadApplication = async () => {
      try {
        let data = await api.getApplication(id);
        // Opening an application is what starts the review stage.
        if (data.status === "New") {
          data = await api.markApplicationInReview(id).catch(() => data);
        }
        if (!active) return;
        setApplication(data);
        setLoadState("ready");
      } catch {
        if (active) setLoadState("error");
      }
    };
    loadApplication();
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    if (!application?.user) {
      setApplicant(null);
      setCredentialsLoading(false);
      return () => {
        active = false;
      };
    }

    setCredentialsLoading(true);
    api
      .getUser(application.user)
      .then((data) => {
        if (active) setApplicant(data);
      })
      .catch(() => {
        if (active) setApplicant(null);
      })
      .finally(() => {
        if (active) setCredentialsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [application?.user]);

  useEffect(() => {
    if (!application?._id) {
      setCredentialReview(null);
      setAttempts([]);
      return undefined;
    }
    let active = true;
    refreshReviewData(application._id)
      .then(() => {
        if (active) setReviewMessage("");
      })
      .catch((requestError) => {
        if (active) setReviewMessage(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [application?._id]);

  const download = async (path) => {
    setMessage("");
    try {
      await path();
    } catch (error) {
      setMessage(error.message);
      notify("error", "Download failed", error.message);
    }
  };

  const approveCredentials = async () => {
    setReviewBusy(true);
    setReviewMessage("");
    try {
      const data = await api.approveCredentials(id);
      setApplication(data.application);
      await refreshReviewData(id);
      setReviewMessage(data.message);
      notify("success", "Credentials approved", data.message);
    } catch (requestError) {
      setReviewMessage(requestError.message);
      notify("error", "Could not approve credentials", requestError.message);
    } finally {
      setReviewBusy(false);
    }
  };

  const allowExam = async () => {
    setReviewBusy(true);
    setReviewMessage("");
    try {
      const data = await api.allowExam(id);
      setApplication(data.application);
      await refreshReviewData(id);
      setReviewMessage(data.message);
      notify("success", "General & IQ exam access allowed", data.message);
    } catch (requestError) {
      setReviewMessage(requestError.message);
      notify("error", "Could not allow exam access", requestError.message);
    } finally {
      setReviewBusy(false);
    }
  };

  const allowRoleExam = async () => {
    if (!id) return;
    setReviewBusy(true);
    setReviewMessage("");
    try {
      const data = await api.allowRoleExam(id);
      setApplication(data.application);
      await refreshReviewData(id);
      setReviewMessage(data.message);
      notify("success", "Role-based exam approved", data.message);
    } catch (requestError) {
      setReviewMessage(requestError.message);
      notify("error", "Could not allow role-based exam", requestError.message);
    } finally {
      setReviewBusy(false);
    }
  };

  const openAttempt = (attemptId) => {
    navigate(`/admin/exams?attempt=${attemptId}`);
  };

  const nextStage = application
    ? nextApplicationStage(application.status)
    : null;
  const applicationClosed = ["Hired", "Rejected"].includes(application?.status);

  const proceedApplication = async () => {
    setStatusBusy(true);
    setStatusError("");
    try {
      const data = await api.proceedApplication(id, { note: statusNote });
      setApplication(data);
      setStatusNote("");
      setMessage(`Moved to ${data.status}.`);
      notify(
        "success",
        "Application moved",
        `${nameOf(data)} is now at the ${data.status} stage.`,
      );
    } catch (requestError) {
      setStatusError(requestError.message);
      notify("error", "Could not move application", requestError.message);
    } finally {
      setStatusBusy(false);
    }
  };

  const openRejectDialog = (event) => {
    rejectTriggerRef.current = event?.currentTarget || null;
    setRejectNote("");
    setRejectError("");
    if (!rejectDialogRef.current?.open) rejectDialogRef.current?.showModal();
  };

  const closeRejectDialog = () => rejectDialogRef.current?.close();

  const handleRejectDialogClose = () => {
    setRejectNote("");
    setRejectError("");
    const trigger = rejectTriggerRef.current;
    if (trigger && document.contains(trigger)) trigger.focus();
    rejectTriggerRef.current = null;
  };

  const submitReject = async (event) => {
    event.preventDefault();
    setRejectBusy(true);
    setRejectError("");
    try {
      const data = await api.updateApplicationStatus(id, {
        status: "Rejected",
        note: rejectNote,
      });
      setApplication(data.application);
      setMessage(data.message);
      notify("success", "Application rejected", data.message);
      rejectDialogRef.current?.close();
    } catch (requestError) {
      setRejectError(requestError.message);
    } finally {
      setRejectBusy(false);
    }
  };

  const grantReapplication = async () => {
    setReapplicationBusy(true);
    setReapplicationError("");
    try {
      const data = await api.grantApplicationReapplication(id);
      setApplication(data.application);
      setMessage(data.message);
      notify("success", "Second chance granted", data.message);
    } catch (requestError) {
      setReapplicationError(requestError.message);
      notify("error", "Could not grant another chance", requestError.message);
    } finally {
      setReapplicationBusy(false);
    }
  };

  const openDocuments = (event) => {
    documentsTriggerRef.current = event?.currentTarget || null;
    setActiveDocumentKey(documents[0]?.key || "");
    if (!documentsDialogRef.current?.open)
      documentsDialogRef.current?.showModal();
  };

  const closeDocuments = () => documentsDialogRef.current?.close();

  const handleDocumentsClose = () => {
    revokeDocumentUrl();
    setActiveDocumentKey("");
    setDocumentError("");
    setDocumentBusy(false);
    const trigger = documentsTriggerRef.current;
    if (trigger && document.contains(trigger)) trigger.focus();
    documentsTriggerRef.current = null;
  };

  if (loadState === "loading") {
    return (
      <div className="max-w-(--container-full) mx-auto px-(--space-16) py-(--space-32)">
        <p className="text-sm text-(--muted)" role="status">
          Loading application…
        </p>
      </div>
    );
  }

  if (loadState === "error" || !application) {
    return (
      <div className="max-w-(--container-full) mx-auto px-(--space-16) py-(--space-32)">
        <Link to="/admin/applications" className={backLinkClass}>
          <IoIosArrowBack aria-hidden="true" /> Back to applications
        </Link>
        <section
          aria-labelledby="application-not-found"
          className="mt-(--space-16) bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16)"
        >
          <h1
            id="application-not-found"
            className="text-2xl font-extrabold uppercase text-(--brand)"
          >
            Application not found
          </h1>
          <p className="mt-(--space-16) text-sm text-(--ink)">
            This application could not be loaded. Return to applications and
            choose another one.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-(--container-full) mx-auto px-(--space-16) sm:px-(--space-24) py-(--space-32)">
      <Link to="/admin/applications" className={backLinkClass}>
        <IoIosArrowBack aria-hidden="true" /> Back to applications
      </Link>

      <header className="mt-(--space-16) mb-(--space-24) flex flex-wrap items-center justify-between gap-(--space-16)">
        <div className="flex items-start gap-(--space-16)">
          <span
            aria-hidden="true"
            className="inline-flex items-center justify-center w-16 h-16 shrink-0 rounded-(--radius-pill) bg-(--info-bg) text-xl font-extrabold text-(--info)"
          >
            {initialsOf(nameOf(application))}
          </span>
          <div>
            <p className="text-sm text-(--muted)">Application profile</p>
            <h1 className="mt-(--space-8) text-2xl sm:text-3xl font-extrabold uppercase text-(--brand)">
              {nameOf(application)}
            </h1>
            <p className="mt-(--space-8) text-sm text-(--muted)">
              Applied for {application.position}
            </p>
          </div>
        </div>
        <span className={`status ${badgeForStatus(application.status)}`}>
          {application.status}
        </span>
      </header>

      <ApplicationRemarks application={application} floating />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-(--space-16) items-start">
        <div className="space-y-(--space-16)">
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
              <span className="text-xs text-(--muted)">
                ID {application._id}
              </span>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-(--space-24) gap-y-(--space-14) py-(--space-16)">
              <div>
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosBusiness aria-hidden="true" /> Application ID
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink) break-all">
                  {application._id}
                </dd>
              </div>
              <div>
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosMail aria-hidden="true" /> Email
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink) break-all">
                  {application.email}
                </dd>
              </div>
              <div>
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosPhonePortrait aria-hidden="true" /> Mobile
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink)">
                  {application.phone || "—"}
                </dd>
              </div>
              <div>
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosBusiness aria-hidden="true" /> Job
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink)">
                  {application.position}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosMegaphone aria-hidden="true" /> Heard about this job
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink)">
                  {application.source || "—"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosTime aria-hidden="true" /> Received
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink)">
                  {formatDate(application.createdAt)}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="inline-flex items-center gap-2 text-xs font-bold uppercase text-(--muted)">
                  <IoIosCheckmarkCircle aria-hidden="true" /> Privacy notice
                </dt>
                <dd className="mt-(--space-8) text-sm text-(--ink)">
                  {application.consentGivenAt
                    ? `Agreed on ${formatDate(application.consentGivenAt)}`
                    : "Not recorded"}
                </dd>
              </div>
            </dl>

            {application.note && (
              <div className="border-t border-(--border) pt-(--space-24)">
                <h2 className="text-sm font-bold uppercase text-(--muted)">
                  Applicant note
                </h2>
                <p className="mt-(--space-8) text-sm leading-relaxed text-(--ink) border-l-4 border-(--info) bg-(--info-bg) px-(--space-16) py-(--space-14) rounded-r-(--radius-sm)">
                  {application.note}
                </p>
              </div>
            )}
          </section>

          {application.status === "Rejected" && (
            <section
              aria-labelledby="reapplication-heading"
              className="mt-(--space-16) border-t border-(--border) pt-(--space-16)"
            >
              <h4
                id="reapplication-heading"
                className="text-xs font-bold uppercase text-(--muted)"
              >
                Another chance for this role
              </h4>
              {application.reapplication?.granted ? (
                <p className="mt-(--space-8) text-sm text-(--muted)">
                  {application.reapplication.usedAt
                    ? "The applicant has used the one-time invitation to apply again."
                    : `A one-time invitation was granted${application.reapplication.byName ? ` by ${application.reapplication.byName}` : ""}.`}
                </p>
              ) : (
                <>
                  <p className="mt-(--space-8) text-sm text-(--muted)">
                    Granting this lets the applicant submit one new application
                    for this role.
                  </p>
                  <button
                    type="button"
                    className={`${primaryButtonClass} mt-(--space-14)`}
                    onClick={grantReapplication}
                    disabled={reapplicationBusy}
                  >
                    {reapplicationBusy ? "Granting…" : "Give one more chance"}
                  </button>
                </>
              )}
              {reapplicationError && (
                <p
                  role="alert"
                  className="mt-(--space-8) text-sm text-(--danger)"
                >
                  {reapplicationError}
                </p>
              )}
            </section>
          )}

          <section
            aria-labelledby="application-progress-heading"
            className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
          >
            <h2
              id="application-progress-heading"
              className="text-lg font-bold uppercase text-(--ink)"
            >
              Progress
            </h2>
            <div className="mt-(--space-16)">
              <ApplicationTimeline status={application.status} />
            </div>
            {(application.timeline || []).length > 0 && (
              <ul className="mt-(--space-24) border-t border-(--border) pt-(--space-16) space-y-(--space-8)">
                {[...application.timeline].reverse().map((entry) => (
                  <li
                    key={entry._id || `${entry.at}-${entry.status}`}
                    className="text-sm text-(--ink)"
                  >
                    <strong>{entry.status}</strong> · {formatDate(entry.at)}
                    {entry.note ? ` — ${entry.note}` : ""}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-(--space-24) border-t border-(--border) pt-(--space-16)">
              <h3
                id="application-actions-heading"
                className="text-sm font-bold uppercase text-(--ink)"
              >
                Manage application
              </h3>

              {message && (
                <p
                  role="status"
                  className="mt-(--space-8) text-sm text-(--muted)"
                >
                  {message}
                </p>
              )}

              <section
                aria-labelledby="status-update-heading"
                className="mt-(--space-16)"
              >
                <h4
                  id="status-update-heading"
                  className="text-xs font-bold uppercase text-(--muted)"
                >
                  Update stage
                </h4>
                <p className="mt-(--space-8) text-sm text-(--muted)">
                  Current status:{" "}
                  <strong className="text-(--ink)">{application.status}</strong>
                  . Use Proceed to move this applicant one stage forward; every
                  change is recorded in the timeline with your name.
                </p>

                {nextStage ? (
                  <>
                    <label className="mt-(--space-14) block max-w-md">
                      <span className="block text-xs font-bold uppercase text-(--muted) mb-(--space-8)">
                        Timeline note (optional)
                      </span>
                      <input
                        type="text"
                        value={statusNote}
                        maxLength={2000}
                        onChange={(event) => setStatusNote(event.target.value)}
                        disabled={statusBusy || rejectBusy}
                        placeholder="What happened at this stage"
                        className={fieldClass}
                      />
                    </label>
                    <div className="mt-(--space-14) flex flex-wrap items-center gap-(--space-14)">
                      <button
                        type="button"
                        className={primaryButtonClass}
                        onClick={proceedApplication}
                        disabled={statusBusy || rejectBusy}
                      >
                        <IoIosArrowForward aria-hidden="true" />
                        {statusBusy ? "Moving…" : `Proceed to ${nextStage}`}
                      </button>
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center justify-center gap-2 px-(--space-16) rounded-(--radius-pill) border border-(--danger) text-(--danger) text-xs font-bold uppercase tracking-wide hover:bg-(--danger-bg) disabled:opacity-50 disabled:cursor-not-allowed"
                        onClick={openRejectDialog}
                        disabled={statusBusy || rejectBusy}
                      >
                        Reject application
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="mt-(--space-14) text-sm text-(--muted)">
                    {applicationClosed
                      ? application.status === "Hired"
                        ? "This applicant has reached the final stage (Hired)."
                        : "This application was rejected and is no longer in the pipeline."
                      : "This application has reached the final stage."}
                  </p>
                )}
                {statusError && (
                  <p
                    role="alert"
                    className="mt-(--space-8) text-sm text-(--danger)"
                  >
                    {statusError}
                  </p>
                )}
              </section>

              <section
                aria-labelledby="documents-heading"
                className="mt-(--space-16) border-t border-(--border) pt-(--space-16)"
              >
                <div className="flex flex-wrap items-center justify-between gap-(--space-8)">
                  <h4
                    id="documents-heading"
                    className="text-xs font-bold uppercase text-(--muted)"
                  >
                    Documents
                  </h4>
                  {documents.length > 0 && (
                    <button
                      type="button"
                      className={ghostButtonClass}
                      onClick={openDocuments}
                    >
                      <IoIosEye aria-hidden="true" /> Preview all documents (
                      {documents.length})
                    </button>
                  )}
                </div>
                {documents.length === 0 ? (
                  <p className="mt-(--space-8) text-sm text-(--muted)">
                    No documents were uploaded.
                  </p>
                ) : (
                  <ul className="mt-(--space-8) space-y-(--space-8)">
                    {documents.map((document) => (
                      <li key={document.key}>
                        <button
                          type="button"
                          onClick={() => download(document.download)}
                          className="flex w-full items-center gap-(--space-14) rounded-(--radius-sm) border border-(--border) p-(--space-14) text-left text-sm text-(--brand) hover:bg-(--info-bg)"
                        >
                          <IoIosDocument size={20} aria-hidden="true" />
                          <span className="truncate">{document.name}</span>
                          <IoIosDownload
                            size={18}
                            className="ml-auto shrink-0"
                            aria-hidden="true"
                          />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </section>

          <section
            aria-labelledby="hiring-review-heading"
            className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
          >
            <div className="flex flex-col gap-(--space-8) sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 id="hiring-review-heading" className="text-lg font-bold uppercase text-(--ink)">Hiring review</h2>
                <p className="mt-(--space-8) text-xs text-(--muted)">
                  Approve credentials, then approve exams in two stages (General + IQ, then Role-based).
                </p>
              </div>
              <span className={`status ${roleUnlocked ? "status--success" : stage1Allowed ? "status--info" : credentialsApproved ? "status--info" : "status--warning"}`}>
                {roleUnlocked ? "Role exam unlocked" : stage1Allowed ? "General & IQ allowed" : credentialsApproved ? "Credentials approved" : "Credentials pending"}
              </span>
            </div>

            {reviewMessage && (
              <p role="status" className="mt-(--space-16) text-sm text-(--muted)">{reviewMessage}</p>
            )}

            <ol className="mt-(--space-16) grid grid-cols-1 gap-(--space-14) lg:grid-cols-3">
              <li className={`rounded-(--radius-md) border p-(--space-16) ${credentialsApproved ? "border-(--border)" : "border-(--brand)"}`}>
                <div className="flex flex-col gap-(--space-14)">
                  <span aria-hidden="true" className={`inline-flex h-(--space-48) w-(--space-48) shrink-0 items-center justify-center rounded-(--radius-pill) text-sm font-extrabold ${credentialsApproved ? "bg-(--success-bg) text-(--success)" : "bg-(--brand) text-(--on-brand)"}`}>
                    {credentialsApproved ? <IoIosCheckmarkCircle size={22} /> : "1"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-(--space-8)">
                      <h3 id="credentials-step-heading" className="text-sm font-bold uppercase text-(--ink)">Step 1 - Credentials</h3>
                      <span className={`status ${credentialsApproved ? "status--success" : "status--warning"}`}>{credentialsApproved ? "Approved" : "Needs review"}</span>
                    </div>
                    {!credentialReview ? (
                      <p className="mt-(--space-8) text-sm text-(--muted)" role="status">Loading review state...</p>
                    ) : credentialsApproved ? (
                      <p className="mt-(--space-8) text-sm text-(--muted)">Approved by {credentialReview.byName || "HR"} on {formatDate(credentialReview.at)}.</p>
                    ) : (
                      <>
                        <p className="mt-(--space-8) text-sm text-(--muted)">Check the applicant's credentials yourself, then approve when you are satisfied.</p>
                        <button type="button" className={`mt-(--space-14) w-full ${primaryButtonClass}`} onClick={approveCredentials} disabled={reviewBusy}>
                          <IoIosCheckmarkCircle size={16} aria-hidden="true" />
                          {reviewBusy ? "Approving..." : "Approve credentials"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </li>

              <li className="rounded-(--radius-md) border border-(--border) p-(--space-16)">
                <div className="flex flex-col gap-(--space-14)">
                  <span aria-hidden="true" className={`inline-flex h-(--space-48) w-(--space-48) shrink-0 items-center justify-center rounded-(--radius-pill) text-sm font-extrabold ${stage1Allowed ? "bg-(--success-bg) text-(--success)" : credentialsApproved ? "bg-(--brand) text-(--on-brand)" : "bg-(--surface-muted) text-(--muted)"}`}>
                    {stage1Allowed ? <IoIosCheckmarkCircle size={22} /> : credentialsApproved ? "2" : <IoIosLock size={18} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-(--space-8)">
                      <h3 id="exam-step-heading" className="text-sm font-bold uppercase text-(--ink)">Stage 1 - General & IQ</h3>
                      <span className={`status ${stage1Allowed ? "status--success" : credentialsApproved ? "status--info" : ""}`}>{stage1Allowed ? "Allowed" : credentialsApproved ? "Ready" : "Locked"}</span>
                    </div>
                    {!credentialReview ? (
                      <p className="mt-(--space-8) text-sm text-(--muted)" role="status">Loading exam status...</p>
                    ) : stage1Allowed ? (
                      <p className="mt-(--space-8) text-sm text-(--muted)">General and IQ are available (either order). General: <strong>{generalStep?.status || "?"}</strong>, IQ: <strong>{iqStep?.status || "?"}</strong>.</p>
                    ) : (
                      <>
                        <p className="mt-(--space-8) text-sm text-(--muted)">{credentialsApproved ? "Allow the General and IQ exams when you are ready." : "Available after you approve the credentials."}</p>
                        {credentialsApproved && (
                          <button type="button" className={`mt-(--space-14) w-full ${primaryButtonClass}`} onClick={allowExam} disabled={reviewBusy}>
                            <IoIosCheckmarkCircle size={16} aria-hidden="true" />
                            {reviewBusy ? "Allowing..." : "Approve General & IQ exam"}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </li>

              <li className="rounded-(--radius-md) border border-(--border) p-(--space-16)">
                <div className="flex flex-col gap-(--space-14)">
                  <span aria-hidden="true" className={`inline-flex h-(--space-48) w-(--space-48) shrink-0 items-center justify-center rounded-(--radius-pill) text-sm font-extrabold ${roleUnlocked ? "bg-(--success-bg) text-(--success)" : generalIqDone && credentialsApproved ? "bg-(--brand) text-(--on-brand)" : "bg-(--surface-muted) text-(--muted)"}`}>
                    {roleUnlocked ? <IoIosCheckmarkCircle size={22} /> : (generalIqDone && credentialsApproved ? "3" : <IoIosLock size={18} />)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-(--space-8)">
                      <h3 className="text-sm font-bold uppercase text-(--ink)">Stage 2 - Role-based</h3>
                      <span className={`status ${roleUnlocked ? "status--success" : roleExamAccess === "pending_review" ? "status--warning" : ""}`}>{roleUnlocked ? "Allowed" : roleExamAccess === "pending_review" ? "Waiting for HR approval" : "Locked"}</span>
                    </div>
                    {!credentialReview ? (
                      <p className="mt-(--space-8) text-sm text-(--muted)" role="status">Loading exam status...</p>
                    ) : roleUnlocked ? (
                      <p className="mt-(--space-8) text-sm text-(--muted)">Role-based exam is unlocked ({roleStep?.status || "ready"}).</p>
                    ) : (
                      <>
                        <p className="mt-(--space-8) text-sm text-(--muted)">{generalIqDone ? "General and IQ are submitted. Approve the Role-based exam when you are ready." : "Available after the applicant submits both General and IQ exams."}</p>
                        {generalIqDone && credentialsApproved && roleExamAccess !== "approved" && !["ready", "in_progress", "submitted", "passed", "failed"].includes(roleStep?.status) && (
                          <button type="button" className={`mt-(--space-14) w-full ${primaryButtonClass}`} onClick={allowRoleExam} disabled={reviewBusy}>
                            <IoIosCheckmarkCircle size={16} aria-hidden="true" />
                            {reviewBusy ? "Allowing..." : "Approve Role-based exam"}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </li>
            </ol>          </section>
        </div>

        <ApplicantCredentials
          applicant={applicant}
          loading={credentialsLoading}
          className="bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
        />
      </div>

      {canReviewExams && (
        <section
          aria-labelledby="exam-results-heading"
          className="mt-(--space-16) bg-(--surface) border border-(--border) rounded-(--radius-md) p-(--space-16) sm:p-(--space-24)"
        >
          <div className="flex flex-col gap-(--space-8) sm:flex-row sm:items-center sm:justify-between">
            <h2
              id="exam-results-heading"
              className="text-lg font-bold uppercase text-(--ink)"
            >
              Exam results
            </h2>
            <div className="flex flex-wrap items-center gap-(--space-14)">
              {credentialReview && (
                <span className="text-xs text-(--muted)">
                  {attempts.length} of 2 attempts used
                </span>
              )}
              <Link to="/admin/exams?tab=attempts" className={ghostButtonClass}>
                See all exams <IoIosArrowForward aria-hidden="true" />
              </Link>
            </div>
          </div>
          <p className="mt-(--space-8) text-xs text-(--muted)">
            Review opens the attempt and its answer sheet on the Exams page.
          </p>
          {!credentialReview ? (
            <p className="mt-(--space-16) text-sm text-(--muted)" role="status">
              Loading exam results…
            </p>
          ) : attempts.length === 0 ? (
            <p className="mt-(--space-16) text-sm text-(--muted)">
              No exam submitted yet. The applicant can start once HR allows exam
              access.
            </p>
          ) : (
            <ul className="mt-(--space-16) grid grid-cols-1 gap-(--space-8) md:grid-cols-2 xl:grid-cols-3">
              {attempts.map((item) => {
                const outcome = examOutcome(item);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="flex h-full w-full flex-col gap-(--space-8) rounded-(--radius-sm) border border-(--border) p-(--space-16) text-left hover:bg-(--info-bg) sm:flex-row sm:items-center sm:gap-(--space-16)"
                      onClick={() => openAttempt(item.id)}
                      aria-label={`Review attempt ${item.attempt}, ${outcome}${
                        item.submittedAt
                          ? `, ${item.score} of ${item.total}`
                          : ""
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-(--space-8)">
                          <strong className="text-sm text-(--ink)">
                            Attempt {item.attempt}
                          </strong>
                          <span
                            className={`status ${examOutcomeClass(outcome)}`}
                          >
                            {outcome}
                          </span>
                        </span>
                        <span className="mt-(--space-8) block text-sm text-(--muted)">
                          {item.submittedAt
                            ? `${item.score}/${item.total} · ${
                                item.total
                                  ? Math.round((item.score / item.total) * 100)
                                  : 0
                              }% · ${formatDate(item.submittedAt)}`
                            : "Not submitted yet"}
                        </span>
                        <span className="mt-(--space-8) block text-xs text-(--muted)">
                          {!item.submittedAt
                            ? "In progress"
                            : item.reviewedAt
                              ? `Reviewed ${formatDate(item.reviewedAt)}`
                              : "Needs review"}
                        </span>
                        {item.late && (
                          <span className="mt-(--space-8) block text-xs text-(--warning)">
                            Submitted late
                          </span>
                        )}
                      </span>
                      <span className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-(--radius-pill) border border-(--brand) px-(--space-14) text-xs font-bold uppercase tracking-wide text-(--brand) sm:w-auto">
                        Review <IoIosArrowForward aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <dialog
        ref={rejectDialogRef}
        className="admin-modal"
        aria-labelledby="reject-dialog-title"
        onClose={handleRejectDialogClose}
      >
        <div className="admin-modal__head">
          <div>
            <h2 id="reject-dialog-title">Reject application</h2>
            <p className="admin-modal__intro">
              {nameOf(application)} applied for {application.position}. This
              moves the application out of the hiring pipeline.
            </p>
          </div>
          <button
            type="button"
            className="admin-modal__close"
            onClick={closeRejectDialog}
            aria-label="Cancel rejection"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <form className="admin-modal__form" onSubmit={submitReject}>
          <div className="admin-modal__field admin-modal__field--full">
            <label htmlFor="reject-note">Reason (optional)</label>
            <textarea
              id="reject-note"
              rows={3}
              maxLength={2000}
              value={rejectNote}
              onChange={(event) => setRejectNote(event.target.value)}
              disabled={rejectBusy}
              placeholder="Why the application was rejected"
            />
            <p className="hint">
              This is saved in the timeline with your name.
            </p>
          </div>
          {rejectError && (
            <p role="alert" className="text-sm text-(--danger)">
              {rejectError}
            </p>
          )}
          <div className="admin-modal__actions">
            <button
              type="button"
              className="admin-modal__btn admin-modal__btn--ghost"
              onClick={closeRejectDialog}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="admin-modal__btn"
              disabled={rejectBusy}
            >
              {rejectBusy ? "Rejecting…" : "Reject application"}
            </button>
          </div>
        </form>
      </dialog>

      <dialog
        ref={documentsDialogRef}
        className="admin-modal admin-modal--wide document-preview-modal"
        aria-labelledby="documents-dialog-title"
        onClose={handleDocumentsClose}
      >
        <div className="admin-modal__head">
          <div>
            <h2 id="documents-dialog-title">Submitted documents</h2>
            <p className="admin-modal__intro">
              {documents.length} file{documents.length === 1 ? "" : "s"} from{" "}
              {nameOf(application)}. Choose a file to preview it; PDF and image
              files open here, other files can be downloaded.
            </p>
          </div>
          <button
            type="button"
            className="admin-modal__close"
            onClick={closeDocuments}
            aria-label="Close document preview"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="document-preview-modal__body">
          <ul
            className="document-preview-modal__list"
            aria-label="Submitted documents"
          >
            {documents.map((document) => (
              <li key={document.key}>
                <button
                  type="button"
                  className={`document-preview-modal__item ${activeDocumentKey === document.key ? "is-active" : ""}`}
                  aria-current={
                    activeDocumentKey === document.key ? "true" : undefined
                  }
                  onClick={() => setActiveDocumentKey(document.key)}
                >
                  <IoIosDocument aria-hidden="true" />
                  <span className="truncate">{document.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="document-preview-modal__pane">
            {documentBusy ? (
              <p className="text-sm text-(--muted)" role="status">
                Loading preview…
              </p>
            ) : documentError ? (
              <p className="text-sm text-(--danger)" role="alert">
                {documentError}
              </p>
            ) : activeDocument?.kind === "pdf" && documentUrl ? (
              <iframe
                src={documentUrl}
                title={`Preview of ${activeDocument.name}`}
                className="document-preview-modal__frame"
              />
            ) : activeDocument?.kind === "image" && documentUrl ? (
              <img
                src={documentUrl}
                alt={`Preview of ${activeDocument.name}`}
                className="document-preview-modal__image"
              />
            ) : (
              <p className="text-sm text-(--muted)">
                This file type cannot be shown here. Download it to view its
                contents.
              </p>
            )}
          </div>
        </div>
        <div className="admin-modal__actions">
          <button
            type="button"
            className="admin-modal__btn admin-modal__btn--ghost"
            onClick={() => activeDocument && download(activeDocument.download)}
            disabled={!activeDocument}
          >
            <IoIosDownload aria-hidden="true" /> Download selected
          </button>
          <button
            type="button"
            className="admin-modal__btn admin-modal__btn--ghost"
            onClick={closeDocuments}
          >
            Close
          </button>
        </div>
      </dialog>
    </div>
  );
};

export default Profile;
