import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useSession } from "../layout/SessionGuard.jsx";
import { notify } from "../utils/notify.js";
import "./ApplicationForm.css";

const MAX_FILE_MB = 5;
const MAX_ROLES = 3;

const normalizeRole = (value = "") => String(value).trim().toLowerCase();

const SOURCE_OPTIONS = [
  "CDO 2 Cycles website",
  "Facebook or social media",
  "Job board",
  "Friend or family",
  "Employee referral",
  "Walk-in",
  "Other",
];

export const ApplicationForm = ({ job, error }) => {
  const [jobs, setJobs] = useState([]);
  const [position, setPosition] = useState(job?.title ?? "");
  const [oneRole, setOneRole] = useState(true);
  const [selectedRoles, setSelectedRoles] = useState([]);
  const [myApplications, setMyApplications] = useState([]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState({ type: "idle", message: "" });
  const [submitted, setSubmitted] = useState(null);
  const { status: sessionStatus, user: account } = useSession();
  const isSignedIn = Boolean(account);
  const isSubmitting = status.type === "submitting";
  const positionOptions =
    job && !jobs.some((item) => item._id === job._id) ? [job, ...jobs] : jobs;

  const seenTitles = new Set();
  const availableForPick = positionOptions.filter((item) => {
    const key = normalizeRole(item.title);
    if (!key || seenTitles.has(key)) return false;
    const matchingApplications = myApplications.filter(
      (application) =>
        (application.job && String(application.job) === String(item._id)) ||
        normalizeRole(application.position) === key,
    );
    if (matchingApplications.some((application) => application.status !== "Rejected")) {
      return false;
    }
    if (
      matchingApplications.length &&
      !matchingApplications.some(
        (application) =>
          application.reapplication?.granted && !application.reapplication.usedAt,
      )
    ) {
      return false;
    }
    seenTitles.add(key);
    return true;
  });
  const activeApplications = myApplications.filter((item) => item.status !== "Rejected");
  const remainingRoles = Math.max(0, MAX_ROLES - activeApplications.length);
  const maxSelectable = Math.min(MAX_ROLES, remainingRoles, availableForPick.length);

  useEffect(() => {
    if (job?.title) setPosition(job.title);
  }, [job?.title]);

  useEffect(() => {
    if (!isSignedIn) {
      setMyApplications([]);
      return undefined;
    }
    let active = true;
    api
      .myApplications()
      .then((data) => {
        if (active) setMyApplications(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        // The server still enforces the quota; the form keeps working.
      });
    return () => {
      active = false;
    };
  }, [isSignedIn]);

  // Keep checked roles within what is still allowed once the applied list loads.
  useEffect(() => {
    setSelectedRoles((current) => current.slice(0, Math.max(0, maxSelectable)));
  }, [maxSelectable]);

  useEffect(() => {
    let active = true;
    const loadJobs = async () => {
      try {
        const data = await api.listJobs("?status=open");
        if (active) setJobs(data);
      } catch {
        // The form still works with the linked job or a general application.
      }
    };
    loadJobs();
    return () => {
      active = false;
    };
  }, []);

  const toggleRole = (event) => {
    const { value, checked } = event.target;
    setSelectedRoles((current) => {
      if (!checked) return current.filter((id) => id !== value);
      if (current.length >= maxSelectable) return current;
      return [...current, value];
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setStatus({ type: "error", message: "Passwords do not match." });
      notify(
        "error",
        "Passwords do not match",
        "Enter the same password in both fields.",
      );
      return;
    }

    if (!oneRole) {
      if (selectedRoles.length === 0) {
        setStatus({ type: "error", message: "Check at least one role." });
        notify(
          "error",
          "Choose a role",
          "Check at least one role you want to apply for.",
        );
        return;
      }
      if (selectedRoles.length > maxSelectable) {
        setStatus({
          type: "error",
          message: `You can choose up to ${maxSelectable} more ${maxSelectable === 1 ? "role" : "roles"}.`,
        });
        return;
      }
    }

    const formData = new FormData(event.currentTarget);
    formData.delete("confirmPassword");
    // Signed-in applicants already have an account; the server links the new
    // application to it from the access token.
    if (isSignedIn) {
      formData.delete("username");
      formData.delete("password");
    }

    if (oneRole) {
      formData.delete("jobs");
      // The hidden job id only belongs to the role picked from that job page.
      if (job && formData.get("position") !== job.title) formData.delete("job");
    } else {
      formData.delete("position");
      formData.delete("job");
      formData.delete("jobs");
      selectedRoles.forEach((id) => formData.append("jobs", id));
    }

    setStatus({ type: "submitting", message: "" });
    try {
      const data = await api.createApplication(formData);
      setSubmitted(data);
      setStatus({ type: "idle", message: "" });
      const count = data?.positions?.length || 1;
      notify(
        "success",
        count > 1 ? "Applications sent" : "Application sent",
        count > 1
          ? `We received your ${count} applications and will email you within 5 working days.`
          : "We received your application and will email you within 5 working days.",
      );
    } catch (requestError) {
      setStatus({ type: "error", message: requestError.message });
      notify("error", "Application not sent", requestError.message);
    }
  };

  if (sessionStatus === "checking") {
    return (
      <p className="application-form__banner" role="status">
        Checking your account…
      </p>
    );
  }

  if (submitted) {
    const accountLinkId = submitted.accountId || account?.id;
    const submittedRoles =
      submitted.positions ||
      (submitted.applications
        ? submitted.applications.map((item) => item.position)
        : [submitted.position]);
    const multiple = submittedRoles.length > 1;
    return (
      <section
        className="application-form__success"
        role="status"
        aria-live="polite"
      >
        <span className="status status--success">
          {multiple ? "Applications sent" : "Application sent"}
        </span>
        <h3>Thanks, {submitted.firstName || "there"}.</h3>
        {multiple ? (
          <p>
            We received your applications for{" "}
            <strong>{submittedRoles.join(", ")}</strong>. We will review them
            and email you at <strong>{submitted.email}</strong> within 5
            working days.
          </p>
        ) : (
          <p>
            We received your application for{" "}
            <strong>{submitted.position}</strong>. We will review it and email
            you at <strong>{submitted.email}</strong> within 5 working days.
          </p>
        )}
        {accountLinkId && (
          <p>
            {isSignedIn
              ? multiple
                ? "These applications have been added to your account so you can track them in your dashboard."
                : "This application has been added to your account so you can track it in your dashboard."
              : multiple
                ? "Your account is ready. Use the username and password you just created to sign in and track your applications."
                : "Your account is ready. Use the username and password you just created to sign in and track your application."}
          </p>
        )}
        <div className="application-form__actions">
          <Link
            className="application-form__secondary"
            to={isSignedIn ? `/user/${accountLinkId}/index` : "/"}
          >
            {isSignedIn ? "Back to dashboard" : "Back to careers"}
          </Link>
          {accountLinkId && (
            <Link
              className="application-form__primary"
              to={`/user/${accountLinkId}/index`}
            >
              {multiple ? "Track applications" : "Track application"}
            </Link>
          )}
        </div>
      </section>
    );
  }

  return (
    <form className="application-form" onSubmit={handleSubmit}>
      {oneRole && job?._id && (
        <input type="hidden" name="job" value={job._id} />
      )}
      {(status.type === "error" || error) && (
        <p className="application-form__banner" role="alert">
          {status.message ||
            `We could not load that role. ${error} You can still send a general application.`}
        </p>
      )}
      {isSignedIn && (
        <p className="hint">
          You’re signed in{account.firstName ? ` as ${account.firstName}` : ""}.
          This application will be added to your account automatically.
        </p>
      )}

      <fieldset className="application-form__group">
        <legend className="application-form__legend">
          Are you applying for one role?
        </legend>
        <div className="application-form__choice">
          <label className="application-form__radio">
            <input
              type="radio"
              name="applyMode"
              value="one"
              checked={oneRole}
              onChange={() => setOneRole(true)}
            />
            <span>Yes, just one role</span>
          </label>
          <label className="application-form__radio">
            <input
              type="radio"
              name="applyMode"
              value="many"
              checked={!oneRole}
              onChange={() => setOneRole(false)}
            />
            <span>No, I want to apply for more than one</span>
          </label>
        </div>
      </fieldset>

      {oneRole ? (
        <div className="field">
          <label htmlFor="apply-position">
            Role you are applying for <span className="note">(required)</span>
          </label>
          <select
            id="apply-position"
            name="position"
            value={position}
            onChange={(event) => setPosition(event.target.value)}
            required
          >
            <option value="">Choose a role</option>
            {positionOptions.map((item) => (
              <option key={item._id} value={item.title}>
                {item.title}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <fieldset
          className="application-form__group"
          aria-describedby="apply-roles-hint"
        >
          <legend className="application-form__legend">
            Check the roles that apply
          </legend>
          <p className="hint" id="apply-roles-hint">
            {remainingRoles === 0
              ? `You have reached the limit of ${MAX_ROLES} roles. Contact HR if you need to change an application.`
              : availableForPick.length === 0
                ? "No other open roles are available right now."
                : `Choose up to ${maxSelectable} ${maxSelectable === 1 ? "role" : "roles"}. Each checked role gets its own application.`}
          </p>
          {availableForPick.length > 0 && (
            <ul className="application-form__role-list">
              {availableForPick.map((item) => {
                const checked = selectedRoles.includes(String(item._id));
                return (
                  <li key={item._id}>
                    <label
                      className={`application-form__role${checked ? " is-checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        name="jobs"
                        value={item._id}
                        checked={checked}
                        disabled={!checked && selectedRoles.length >= maxSelectable}
                        onChange={toggleRole}
                      />
                      <span>
                        <strong>{item.title}</strong>
                        <span className="application-form__role-meta">
                          {[item.department, item.location]
                            .filter(Boolean)
                            .join(" · ") || "CDO 2 Cycles"}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          {selectedRoles.length > 0 && (
            <p className="hint" role="status">
              {selectedRoles.length} selected
            </p>
          )}
        </fieldset>
      )}

      <div className="application-form__row">
        <div className="field">
          <label htmlFor="apply-first-name">
            First name <span className="note">(required)</span>
          </label>
          <input
            id="apply-first-name"
            name="firstName"
            type="text"
            autoComplete="given-name"
            maxLength={80}
            defaultValue={account?.firstName || ""}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="apply-last-name">
            Last name <span className="note">(required)</span>
          </label>
          <input
            id="apply-last-name"
            name="lastName"
            type="text"
            autoComplete="family-name"
            maxLength={80}
            defaultValue={account?.lastName || ""}
            required
          />
        </div>
      </div>

      <div className="application-form__row">
        {!isSignedIn && (
          <div className="field">
            <label htmlFor="apply-username">
              Username <span className="note">(optional)</span>
            </label>
            <input
              id="apply-username"
              name="username"
              type="text"
              autoComplete="username"
              minLength={3}
              maxLength={40}
              pattern="[A-Za-z0-9._-]+"
              aria-describedby="apply-username-hint"
            />
            <p className="hint" id="apply-username-hint">
              3–40 characters: letters, numbers, dots, dashes or underscores.
              Add a password to create an account and track your application.
            </p>
          </div>
        )}

        <div className="field">
          <label htmlFor="apply-email">
            Email address <span className="note">(required)</span>
          </label>
          <input
            id="apply-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            placeholder="you@example.com"
            defaultValue={account?.email || ""}
            required
          />
        </div>
      </div>

      {!isSignedIn && (
        <div className="application-form__row">
          <div className="field">
            <label htmlFor="apply-password">
              Password <span className="note">(optional)</span>
            </label>
            <input
              id="apply-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby="apply-password-hint"
            />
            <p className="hint" id="apply-password-hint">
              8 to 72 characters. Leave blank if you do not want an account.
            </p>
          </div>

          <div className="field">
            <label htmlFor="apply-confirm-password">
              Confirm password <span className="note">(optional)</span>
            </label>
            <input
              id="apply-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </div>
        </div>
      )}

      <div className="application-form__row">
        <div className="field">
          <label htmlFor="apply-phone">
            Mobile number <span className="note">(optional)</span>
          </label>
          <input
            id="apply-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            maxLength={24}
            placeholder="0917 123 4567"
            defaultValue={account?.phone || ""}
          />
        </div>

        <div className="field">
          <label htmlFor="apply-source">
            Where did you learn about this job opening?{" "}
            <span className="note">(optional)</span>
          </label>
          <select id="apply-source" name="source" defaultValue="">
            <option value="">Choose an option</option>
            {SOURCE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="apply-note">
          Short note <span className="note">(optional)</span>
        </label>
        <textarea
          id="apply-note"
          name="note"
          rows={3}
          maxLength={2000}
          placeholder="Tell us about your experience or why this role interests you."
        />
      </div>

      <div className="application-form__row">
        <div className="field">
          <label htmlFor="apply-resume">
            Résumé <span className="note">(optional)</span>
          </label>
          <input
            id="apply-resume"
            name="resume"
            type="file"
            accept=".pdf,.doc,.docx"
            aria-describedby="apply-resume-hint"
          />
          <p className="hint" id="apply-resume-hint">
            PDF, DOC or DOCX. Up to {MAX_FILE_MB} MB.
          </p>
        </div>

        <div className="field">
          <label htmlFor="apply-additional-files">
            Additional files <span className="note">(optional)</span>
          </label>
          <input
            id="apply-additional-files"
            name="additionalFiles"
            type="file"
            accept=".pdf,.doc,.docx"
            multiple
            aria-describedby="apply-additional-files-hint"
          />
          <p className="hint" id="apply-additional-files-hint">
            Certificates or letters. Up to 3 files, {MAX_FILE_MB} MB each.
          </p>
        </div>
      </div>

      <label className="application-form__consent" htmlFor="apply-consent">
        <input
          id="apply-consent"
          name="consent"
          type="checkbox"
          value="yes"
          required
        />
        <span>
          I agree that CDO 2 Cycles may keep my application and files for up to
          12 months to consider me for this and similar roles. See the{" "}
          <a href="#privacy">privacy notice</a>.
        </span>
      </label>

      <div className="application-form__actions">
        <Link
          className="application-form__secondary"
          to={isSignedIn ? `/user/${account.id}/index` : "/"}
        >
          {isSignedIn ? "Back to dashboard" : "Cancel"}
        </Link>
        <button
          type="submit"
          className="application-form__primary"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Sending application…" : "Send application"}
        </button>
      </div>
    </form>
  );
};
