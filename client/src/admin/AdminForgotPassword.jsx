import { useState } from "react";
import { Link } from "react-router-dom";
import logo from "../../media/images/logo.png";
import { api } from "../api.js";
import { ErrorBanner } from "../components/FormField.jsx";
import "./admin-modal.css";

export const AdminForgotPassword = () => {
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    const value = identifier.trim();
    if (!value) {
      setError("Enter the email or mobile number you used for your account.");
      return;
    }
    setIsSubmitting(true);
    try {
      const data = await api.forgotPassword({ identifier: value });
      setMessage(
        data.message ||
          "If an account matches the details you entered, we sent a password reset link.",
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-surface-muted flex items-center justify-center px-4 py-10">
      <section className="bg-surface w-full max-w-md p-6 sm:p-10 rounded-radius-md border border-border">
        <div className="flex justify-center mb-4">
          <img
            src={logo}
            alt="CDO 2 Cycles"
            className="w-20 h-20 object-contain"
          />
        </div>
        <h1 className="text-2xl font-extrabold uppercase text-brand text-center">
          Forgot password
        </h1>
        <p className="text-sm text-muted text-center mt-4">
          Enter the email address or mobile number on your HR account. We’ll
          send a link to reset your password.
        </p>

        <form
          className="mt-6 flex flex-col gap-5"
          onSubmit={handleSubmit}
          noValidate
        >
          <ErrorBanner message={error} />
          {message && (
            <p
              className="text-sm text-success bg-success-bg border border-success rounded-radius-sm px-4 py-3"
              role="status"
            >
              {message}
            </p>
          )}

          <div className="admin-modal__field">
            <label htmlFor="admin-forgot-identifier">
              Email or mobile number
            </label>
            <input
              id="admin-forgot-identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              inputMode="email"
              placeholder="you@example.com or 0917 123 4567"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="admin-modal__btn w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Sending link…" : "Send reset link"}
          </button>
          <Link
            to="/admin/login"
            className="text-sm font-bold text-brand underline text-center"
          >
            Back to HR sign in
          </Link>
        </form>
      </section>
    </main>
  );
};
