import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faMoon, faSun, faEnvelopeCircleCheck, faRotateRight } from "@fortawesome/free-solid-svg-icons";
import "./Login.css";
import "./Register.css";
import { useAppContext } from "../context/AppContext";
import { buildApiUrl } from "../utils/api";

// ── Post-registration: "Check your inbox" screen ─────────────────────────────

function VerifyEmailPrompt({ email, themeMode, toggleTheme }) {
  const [resendStatus, setResendStatus] = useState("idle"); // idle | loading | sent | error

  const handleResend = async () => {
    setResendStatus("loading");
    try {
      const res = await fetch(buildApiUrl("/api/auth/resend-verification"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await res.json();
      setResendStatus(result.success ? "sent" : "error");
    } catch {
      setResendStatus("error");
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <Link to="/" className="button-tertiary auth-back-link">
          <FontAwesomeIcon icon={faArrowLeft} /> Back to home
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
          <span className="verify-email-icon" aria-hidden="true">
            <FontAwesomeIcon icon={faEnvelopeCircleCheck} />
          </span>

          <div className="auth-card-heading">
            <span className="section-badge">One more step</span>
            <h1>Check your inbox</h1>
          </div>

          <p className="verify-email-body">
            We sent a verification link to{" "}
            <strong>{email}</strong>. Click the link in that email to activate your account.
          </p>

          <p className="verify-email-hint">
            Didn't receive it? Check your spam folder, or resend below.
          </p>

          <button
            type="button"
            className="auth-submit verify-resend-btn"
            onClick={handleResend}
            disabled={resendStatus === "loading" || resendStatus === "sent"}
          >
            {resendStatus === "loading" ? (
              "Sending…"
            ) : resendStatus === "sent" ? (
              "Email sent!"
            ) : (
              <>
                <FontAwesomeIcon icon={faRotateRight} /> Resend verification email
              </>
            )}
          </button>

          {resendStatus === "error" && (
            <p className="form-message error-text">
              Something went wrong. Please try again.
            </p>
          )}

          <p className="login-text" style={{ marginTop: "16px" }}>
            Already verified? <Link to="/login">Login</Link>
          </p>
        </section>
      </div>
    </div>
  );
}

// ── Main Register component ───────────────────────────────────────────────────

function Register() {
  const navigate = useNavigate();
  const { themeMode, toggleTheme } = useAppContext();

  const [form, setForm] = useState({
    name: "",
    email: "",
    address: "",
    contact: "",
    password: "",
    confirmPassword: "",
    organization: "",
  });

  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState(null); // non-null = show verify screen

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");

    if (form.password !== form.confirmPassword) {
      setMessage("Password and confirm password must match.");
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch(buildApiUrl("/api/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: form.email,
          password: form.password,
          organization: form.organization,
          address: form.address,
          contact: form.contact,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        setMessage(result.message);
        setIsLoading(false);
        return;
      }

      // Show the "check your inbox" screen
      setRegisteredEmail(form.email);
    } catch (error) {
      console.error("Registration error:", error);
      setMessage("Unable to connect to server. Please try again.");
    }

    setIsLoading(false);
  };

  // ── After successful registration, swap to verification screen ──────────────
  if (registeredEmail) {
    return (
      <VerifyEmailPrompt
        email={registeredEmail}
        themeMode={themeMode}
        toggleTheme={toggleTheme}
      />
    );
  }

  // ── Registration form ────────────────────────────────────────────────────────
  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <Link to="/" className="button-tertiary auth-back-link">
          <FontAwesomeIcon icon={faArrowLeft} /> Back to home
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

      <div className="register-layout">
        <section className="auth-panel auth-panel-copy register-copy">
          <span className="section-badge">Create your workspace</span>
          <h1>Professional messaging workspace.</h1>
          <p>
            Register an account, connect to your organization, and explore the powerful messaging
            features we offer.
          </p>
          <div className="auth-highlights">
            <article>
              <strong>Bulk SMS</strong>
              <span>Rapid promotional and transactional sends.</span>
            </article>
            <article>
              <strong>OTP & alerts</strong>
              <span>Reliable UI for fast delivery-focused workflows.</span>
            </article>
            <article>
              <strong>Detailed analytics</strong>
              <span>Measure queue health and campaign outcomes.</span>
            </article>
          </div>
        </section>

        <section className="auth-panel auth-card register-card">
          <div className="auth-card-heading">
            <span className="section-badge">Registration</span>
            <h1>Create account</h1>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="register-form-grid">
              <div className="input-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  name="name"
                  placeholder="Enter your full name"
                  value={form.name}
                  onChange={handleChange}
                  required
                  disabled={isLoading}
                />
              </div>

              <div className="input-group">
                <label>Email Address *</label>
                <input
                  type="email"
                  name="email"
                  placeholder="Enter your email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  disabled={isLoading}
                />
              </div>

              <div className="input-group">
                <label>Organization *</label>
                <input
                  type="text"
                  name="organization"
                  placeholder="Company or organization name"
                  value={form.organization}
                  onChange={handleChange}
                  required
                  disabled={isLoading}
                />
              </div>

              <div className="input-group">
                <label>Contact Number *</label>
                <input
                  type="tel"
                  name="contact"
                  placeholder="Enter contact number"
                  value={form.contact}
                  onChange={handleChange}
                  required
                  disabled={isLoading}
                />
              </div>

              <div className="input-group register-form-span">
                <label>Address *</label>
                <input
                  type="text"
                  name="address"
                  placeholder="Enter your address"
                  value={form.address}
                  onChange={handleChange}
                  required
                  disabled={isLoading}
                />
              </div>

              <div className="input-group">
                <label>Password *</label>
                <input
                  type="password"
                  name="password"
                  placeholder="Min. 6 characters"
                  value={form.password}
                  onChange={handleChange}
                  required
                  disabled={isLoading}
                  minLength="6"
                />
              </div>

              <div className="input-group">
                <label>Confirm Password *</label>
                <input
                  type="password"
                  name="confirmPassword"
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  required
                  disabled={isLoading}
                />
              </div>
            </div>

            {message && <p className="form-message error-text">{message}</p>}

            <button type="submit" className="auth-submit" disabled={isLoading}>
              {isLoading ? "Creating account…" : "Register"}
            </button>
          </form>

          <p className="login-text">
            Already have an account? <Link to="/login">Login</Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default Register;
