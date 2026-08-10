import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faMoon, faSun, faRotateRight } from "@fortawesome/free-solid-svg-icons";
import "./Login.css";
import { useAppContext, hasActiveSubscription } from "../context/AppContext";
import { buildApiUrl } from "../utils/api";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, themeMode, toggleTheme } = useAppContext();

  const [form, setForm] = useState({
    email: location.state?.email || "",
    password: "",
  });
  const [notice] = useState(location.state?.message || "");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [unverifiedEmail, setUnverifiedEmail] = useState(null);
  const [resendStatus, setResendStatus] = useState("idle");

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
    if (unverifiedEmail) {
      setUnverifiedEmail(null);
      setResendStatus("idle");
      setError("");
    }
  };

  const handleResend = async () => {
    if (!unverifiedEmail) return;
    setResendStatus("loading");
    try {
      const res = await fetch(buildApiUrl("/api/auth/resend-verification"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: unverifiedEmail }),
      });
      const result = await res.json();
      setResendStatus(result.success ? "sent" : "error");
    } catch {
      setResendStatus("error");
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    setUnverifiedEmail(null);
    setResendStatus("idle");

    try {
      const res = await fetch(buildApiUrl("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const result = await res.json();

      if (!result.success) {
        if (result.emailUnverified) {
          setUnverifiedEmail(result.email || form.email);
        }
        setError(result.message);
        setIsLoading(false);
        return;
      }

      const sessionUser = login(result.user, result.token);

      // ── Post-login redirect logic ─────────────────────────────────────────
      if (sessionUser?.role === "admin") {
        navigate("/admin");
      } else if (!hasActiveSubscription(sessionUser)) {
        // No active plan → send to subscription page to pick one
        navigate("/dashboard/subscription");
      } else {
        navigate("/dashboard");
      }
    } catch (requestError) {
      console.error("Login error:", requestError);
      setError(
        requestError.message?.includes("Failed to fetch")
          ? "Cannot connect to server. Please make sure backend is running."
          : "An error occurred during login. Please try again."
      );
      setIsLoading(false);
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

      <div className="auth-layout">
        <section className="auth-panel auth-panel-copy">
          <h1>Launch a polished campaign in minutes.</h1>
          <p>Sign in to explore the dashboard, campaign flows, scheduling views, and analytics.</p>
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

        <section className="auth-panel auth-card">
          <div className="auth-card-heading">
            <span className="section-badge">Secure login</span>
            <h1>Welcome back</h1>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>Email Address</label>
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
              <div className="input-group-row">
                <label>Password</label>
                <Link to="/forgot-password" className="auth-helper-link">Forgot password?</Link>
              </div>
              <input
                type="password"
                name="password"
                placeholder="Enter your password"
                value={form.password}
                onChange={handleChange}
                required
                disabled={isLoading}
              />
            </div>

            {notice && <p className="form-message success-text">{notice}</p>}

            {error && (
              <div className="form-message error-text">
                <p style={{ margin: 0 }}>{error}</p>
                {unverifiedEmail && (
                  <div style={{ marginTop: "10px" }}>
                    {resendStatus === "sent" ? (
                      <p className="success-text" style={{ margin: 0, fontSize: "0.875rem" }}>
                        Verification email sent! Check your inbox.
                      </p>
                    ) : (
                      <button
                        type="button"
                        className="resend-inline-btn"
                        onClick={handleResend}
                        disabled={resendStatus === "loading"}
                      >
                        <FontAwesomeIcon icon={faRotateRight} />
                        {resendStatus === "loading" ? " Sending…" : " Resend verification email"}
                      </button>
                    )}
                    {resendStatus === "error" && (
                      <p style={{ margin: "6px 0 0", fontSize: "0.8rem", color: "inherit" }}>
                        Could not send email. Please try again.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <button type="submit" className="auth-submit" disabled={isLoading}>
              {isLoading ? "Signing in..." : "Login"}
            </button>
          </form>

          <p className="register-text">
            Don&apos;t have an account? <Link to="/register">Register</Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default Login;
