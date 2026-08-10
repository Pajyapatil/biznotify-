import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCircleCheck,
  faCircleXmark,
  faSpinner,
  faMoon,
  faSun,
  faEnvelopeCircleCheck,
  faRotateRight,
} from "@fortawesome/free-solid-svg-icons";
import "./Login.css";
import "./Register.css";
import { useAppContext } from "../context/AppContext";
import { buildApiUrl } from "../utils/api";

/**
 * /verify-email/:token
 *
 * Two-step flow to survive Gmail's link pre-fetcher:
 *
 *  1. On mount → GET /api/auth/verify-email/:token  (read-only, safe for bots)
 *     • "ready"         → show "Confirm your email" button
 *     • "alreadyDone"   → show success immediately (already verified)
 *     • "invalid"       → show error + inline resend form
 *
 *  2. User clicks "Confirm" → POST /api/auth/verify-email/:token  (mutating)
 *     • success → success screen
 *     • failure → error screen with resend
 *
 * Gmail's scanner only fires GET requests and never clicks buttons,
 * so the token is never consumed before the real user arrives.
 */
function VerifyEmail() {
  const { token } = useParams();
  const { themeMode, toggleTheme } = useAppContext();

  // "checking" | "ready" | "confirming" | "success" | "alreadyDone" | "invalid" | "serverError"
  const [phase, setPhase] = useState("checking");
  const [errorMessage, setErrorMessage] = useState("");

  // Resend form
  const [resendEmail, setResendEmail] = useState("");
  const [resendStatus, setResendStatus] = useState("idle"); // idle | loading | sent | error

  // ── Step 1: check token validity on mount (GET — read-only) ────────────────
  useEffect(() => {
    if (!token || token.trim() === "") {
      setPhase("invalid");
      setErrorMessage("No verification token found in the URL.");
      return;
    }

    const checkToken = async () => {
      try {
        const res = await fetch(buildApiUrl(`/api/auth/verify-email/${token}`));
        const result = await res.json();

        if (!result.success) {
          setPhase("invalid");
          setErrorMessage(result.message || "This verification link is invalid or has expired.");
          return;
        }

        if (result.alreadyVerified) {
          setPhase("alreadyDone");
          return;
        }

        // Token is valid — let the user confirm
        setPhase("ready");
      } catch {
        setPhase("serverError");
        setErrorMessage("Unable to connect to server. Please try again.");
      }
    };

    checkToken();
  }, [token]);

  // ── Step 2: actually verify on button click (POST — mutating) ─────────────
  const handleConfirm = async () => {
    setPhase("confirming");
    try {
      const res = await fetch(buildApiUrl(`/api/auth/verify-email/${token}`), {
        method: "POST",
      });
      const result = await res.json();

      if (result.success) {
        setPhase("success");
      } else {
        setPhase("invalid");
        setErrorMessage(result.message || "Verification failed. The link may have already been used.");
      }
    } catch {
      setPhase("serverError");
      setErrorMessage("Unable to connect to server. Please try again.");
    }
  };

  // ── Resend handler ─────────────────────────────────────────────────────────
  const handleResend = async () => {
    if (!resendEmail.trim()) return;
    setResendStatus("loading");
    try {
      const res = await fetch(buildApiUrl("/api/auth/resend-verification"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resendEmail.trim().toLowerCase() }),
      });
      const result = await res.json();
      setResendStatus(result.success ? "sent" : "error");
    } catch {
      setResendStatus("error");
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <Link to="/" className="button-tertiary auth-back-link">
          Back to home
        </Link>
        <button
          type="button"
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label={`Switch to ${themeMode === "dark" ? "light" : "dark"} mode`}
        >
          <FontAwesomeIcon icon={themeMode === "dark" ? faSun : faMoon} />
        </button>
      </div>

      <div className="verify-email-wrapper">
        <section className="auth-panel auth-card verify-email-card">

          {/* ── Checking token (GET in progress) ── */}
          {phase === "checking" && (
            <>
              <span className="verify-email-icon verify-icon-loading" aria-hidden="true">
                <FontAwesomeIcon icon={faSpinner} spin />
              </span>
              <div className="auth-card-heading"><h1>Checking link…</h1></div>
              <p className="verify-email-body">Just a moment while we validate your link.</p>
            </>
          )}

          {/* ── Token valid — waiting for user to confirm ── */}
          {phase === "ready" && (
            <>
              <span className="verify-email-icon" aria-hidden="true">
                <FontAwesomeIcon icon={faEnvelopeCircleCheck} />
              </span>
              <div className="auth-card-heading">
                <span className="section-badge">One click away</span>
                <h1>Confirm your email</h1>
              </div>
              <p className="verify-email-body">
                Your verification link looks good! Click the button below to activate your account.
              </p>
              <button
                type="button"
                className="auth-submit"
                onClick={handleConfirm}
              >
                Verify my email address
              </button>
            </>
          )}

          {/* ── POST in progress ── */}
          {phase === "confirming" && (
            <>
              <span className="verify-email-icon verify-icon-loading" aria-hidden="true">
                <FontAwesomeIcon icon={faSpinner} spin />
              </span>
              <div className="auth-card-heading"><h1>Verifying…</h1></div>
              <p className="verify-email-body">Please wait while we activate your account.</p>
            </>
          )}

          {/* ── Success ── */}
          {(phase === "success" || phase === "alreadyDone") && (
            <>
              <span className="verify-email-icon verify-icon-success" aria-hidden="true">
                <FontAwesomeIcon icon={faCircleCheck} />
              </span>
              <div className="auth-card-heading">
                <span className="section-badge">All done</span>
                <h1>Email verified!</h1>
              </div>
              <p className="verify-email-body">
                {phase === "alreadyDone"
                  ? "Your email was already verified. You can log in."
                  : "Your email has been verified. You can now log in."}
              </p>
              <Link
                to="/login"
                className="auth-submit"
                style={{ textAlign: "center", display: "block" }}
              >
                Continue to Login
              </Link>
            </>
          )}

          {/* ── Invalid / expired / already used ── */}
          {(phase === "invalid" || phase === "serverError") && (
            <>
              <span className="verify-email-icon verify-icon-error" aria-hidden="true">
                <FontAwesomeIcon icon={faCircleXmark} />
              </span>
              <div className="auth-card-heading">
                <span className="section-badge">Problem</span>
                <h1>Verification failed</h1>
              </div>
              <p className="verify-email-body">{errorMessage}</p>

              {resendStatus === "sent" ? (
                <p className="verify-email-hint" style={{ color: "var(--brand-strong)", fontWeight: 600 }}>
                  A new verification link has been sent — check your inbox (and spam folder).
                </p>
              ) : (
                <>
                  <p className="verify-email-hint">
                    Enter your email below to receive a fresh verification link.
                  </p>
                  <div className="input-group" style={{ textAlign: "left", marginBottom: "12px" }}>
                    <label>Email Address</label>
                    <input
                      type="email"
                      placeholder="Enter your registered email"
                      value={resendEmail}
                      onChange={(e) => setResendEmail(e.target.value)}
                      disabled={resendStatus === "loading"}
                    />
                  </div>
                  <button
                    type="button"
                    className="auth-submit verify-resend-btn"
                    onClick={handleResend}
                    disabled={resendStatus === "loading" || !resendEmail.trim()}
                  >
                    <FontAwesomeIcon icon={faRotateRight} />
                    {resendStatus === "loading" ? " Sending…" : " Resend verification email"}
                  </button>
                  {resendStatus === "error" && (
                    <p className="form-message error-text" style={{ marginTop: "10px" }}>
                      Something went wrong. Please try again.
                    </p>
                  )}
                </>
              )}

              <p className="login-text" style={{ marginTop: "16px" }}>
                Already verified? <Link to="/login">Login</Link>
              </p>
            </>
          )}

        </section>
      </div>
    </div>
  );
}

export default VerifyEmail;
