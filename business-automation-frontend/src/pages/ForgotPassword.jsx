import { useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faMoon, faSun } from "@fortawesome/free-solid-svg-icons";
import "./Login.css";
import { useAppContext } from "../context/AppContext";
import { buildApiUrl } from "../utils/api";

function ForgotPassword() {
  const { themeMode, toggleTheme } = useAppContext();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsLoading(true);
    setMessage("");
    setError("");
    setPreviewUrl("");

    try {
      const response = await fetch(buildApiUrl("/api/auth/forgot-password"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.message || "Unable to request a reset link.");
        setIsLoading(false);
        return;
      }

      setMessage(result.message);
      setPreviewUrl(result.previewUrl || "");
    } catch (requestError) {
      console.error("Forgot password error:", requestError);
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <Link to="/login" className="button-tertiary auth-back-link">
          <FontAwesomeIcon icon={faArrowLeft} /> Back to login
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
          <h1>Reset access without losing your workspace.</h1>
          <p>Enter your account email and we’ll send a secure password reset link that expires automatically.</p>

          <div className="auth-highlights">
            <article>
              <strong>Secure token</strong>
              <span>Reset links expire after one hour.</span>
            </article>
            <article>
              <strong>Email delivery</strong>
              <span>The reset flow uses the same delivery service as the rest of the app.</span>
            </article>
            <article>
              <strong>Fast recovery</strong>
              <span>Choose a new password and return to the dashboard right away.</span>
            </article>
          </div>
        </section>

        <section className="auth-panel auth-card">
          <div className="auth-card-heading">
            <span className="section-badge">Password recovery</span>
            <h1>Forgot password</h1>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label>Email Address</label>
              <input
                type="email"
                placeholder="Enter your account email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                disabled={isLoading}
              />
            </div>

            {message && <p className="form-message">{message}</p>}
            {error && <p className="form-message error-text">{error}</p>}

            {previewUrl && (
              <div className="auth-status-card">
                <strong>Fallback delivery preview</strong>
                <p>The email service is in fallback mode, so you can open the reset link directly here.</p>
                <a href={previewUrl} className="auth-preview-link">
                  Open reset password link
                </a>
              </div>
            )}

            <button type="submit" className="auth-submit" disabled={isLoading}>
              {isLoading ? "Sending link..." : "Send reset link"}
            </button>
          </form>

          <p className="register-text">
            Remembered it? <Link to="/login">Back to login</Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default ForgotPassword;
