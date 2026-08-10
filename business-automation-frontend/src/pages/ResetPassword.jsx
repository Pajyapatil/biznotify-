import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faMoon, faSun } from "@fortawesome/free-solid-svg-icons";
import "./Login.css";
import { useAppContext } from "../context/AppContext";
import { buildApiUrl } from "../utils/api";

function ResetPassword() {
  const navigate = useNavigate();
  const { token } = useParams();
  const { themeMode, toggleTheme } = useAppContext();
  const [form, setForm] = useState({
    password: "",
    confirmPassword: "",
  });
  const [isCheckingToken, setIsCheckingToken] = useState(true);
  const [isValidToken, setIsValidToken] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const validateToken = async () => {
      try {
        const response = await fetch(buildApiUrl(`/api/auth/reset-password/${token}`));
        const result = await response.json();
        setIsValidToken(response.ok && result.success);
        if (!response.ok || !result.success) {
          setError(result.message || "This reset link is invalid or has expired.");
        }
      } catch (requestError) {
        console.error("Validate token error:", requestError);
        setError("Unable to validate this reset link right now.");
      } finally {
        setIsCheckingToken(false);
      }
    };

    validateToken();
  }, [token]);

  const handleChange = (event) => {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (form.password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("New password and confirm password must match.");
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(buildApiUrl(`/api/auth/reset-password/${token}`), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password: form.password }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.message || "Unable to reset password.");
        setIsLoading(false);
        return;
      }

      setMessage(result.message);
      setTimeout(() => navigate("/login"), 1200);
    } catch (requestError) {
      console.error("Reset password error:", requestError);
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
          <h1>Create a fresh password and get back in.</h1>
          <p>This secure link is checked before we let you save a new password, so expired or reused links are blocked automatically.</p>

          <div className="auth-highlights">
            <article>
              <strong>Protected link</strong>
              <span>Each reset token is time-limited and single-use.</span>
            </article>
            <article>
              <strong>Quick sign-in</strong>
              <span>Once saved, you can log in immediately with the new password.</span>
            </article>
            <article>
              <strong>Safe fallback</strong>
              <span>If the link has expired, just request a fresh one from the login screen.</span>
            </article>
          </div>
        </section>

        <section className="auth-panel auth-card">
          <div className="auth-card-heading">
            <span className="section-badge">New password</span>
            <h1>Reset password</h1>
          </div>

          {isCheckingToken ? (
            <p className="form-message">Checking your reset link...</p>
          ) : !isValidToken ? (
            <div className="auth-status-card">
              <strong>Reset link unavailable</strong>
              <p>{error || "This reset link is invalid or has expired."}</p>
              <Link to="/forgot-password" className="auth-preview-link">
                Request a new reset link
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="input-group">
                <label>New Password</label>
                <input
                  type="password"
                  name="password"
                  placeholder="Enter a new password"
                  value={form.password}
                  onChange={handleChange}
                  required
                  disabled={isLoading}
                />
              </div>

              <div className="input-group">
                <label>Confirm Password</label>
                <input
                  type="password"
                  name="confirmPassword"
                  placeholder="Confirm your new password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  required
                  disabled={isLoading}
                />
              </div>

              {message && <p className="form-message">{message}</p>}
              {error && <p className="form-message error-text">{error}</p>}

              <button type="submit" className="auth-submit" disabled={isLoading}>
                {isLoading ? "Saving..." : "Update password"}
              </button>
            </form>
          )}

          <p className="register-text">
            Need another link? <Link to="/forgot-password">Send a new reset email</Link>
          </p>
        </section>
      </div>
    </div>
  );
}

export default ResetPassword;
