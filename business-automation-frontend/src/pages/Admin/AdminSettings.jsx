import { useEffect, useState } from "react";
import "../AppPages.css";
import "../Settings.css";
import "./AdminSettings.css";
import { useAppContext } from "../../context/AppContext";

function AdminSettings() {
  const { currentUser, settings, updateProfile, changePassword, updateSettings } = useAppContext();
  const [activeTab, setActiveTab] = useState("profile");
  const [statusMessage, setStatusMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [profileForm, setProfileForm] = useState({
    name: "",
    email: "",
    contact: "",
    address: "",
    organization: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [platformForm, setPlatformForm] = useState(settings);

  useEffect(() => {
    setProfileForm((current) => ({
      ...current,
      name: currentUser?.name || "",
      email: currentUser?.email || "",
      contact: currentUser?.contact || "",
      address: currentUser?.address || "",
      organization: currentUser?.organization || "",
    }));
  }, [currentUser]);

  useEffect(() => {
    setPlatformForm(settings);
  }, [settings]);

  const handleProfileSave = async () => {
    const result = await updateProfile(profileForm);
    setStatusMessage(result.success ? "Admin profile updated successfully." : result.error);
  };

  const handlePasswordSave = async () => {
    if (profileForm.newPassword !== profileForm.confirmPassword) {
      setPasswordMessage("New password and confirm password must match.");
      return;
    }

    if (profileForm.newPassword.length < 6) {
      setPasswordMessage("Password must be at least 6 characters.");
      return;
    }

    const result = await changePassword(profileForm.currentPassword, profileForm.newPassword);
    if (!result.success) {
      setPasswordMessage(result.error);
      return;
    }

    setPasswordMessage("Password updated successfully.");
    setProfileForm((current) => ({
      ...current,
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    }));
  };

  const handlePlatformSave = async () => {
    const result = await updateSettings(platformForm);
    setStatusMessage(result.success ? "Admin workspace settings updated successfully." : result.error);
  };

  return (
    <div className="app-page settings-page admin-settings-page">
      <section className="app-hero">
        <div>
          <span className="app-badge">Admin settings</span>
          <h1>Workspace settings</h1>
          <p>Manage your admin profile, security, and shared workspace defaults from one place.</p>
        </div>
      </section>

      <div className="settings-tabs">
        <button className={`tab-button ${activeTab === "profile" ? "active" : ""}`} onClick={() => setActiveTab("profile")}>
          Profile
        </button>
        <button className={`tab-button ${activeTab === "platform" ? "active" : ""}`} onClick={() => setActiveTab("platform")}>
          Platform
        </button>
      </div>

      {activeTab === "profile" && (
        <section className="split-grid">
          <article className="form-card">
            <div className="section-title-row">
              <div>
                <span className="app-badge">Profile</span>
                <h3>Admin information</h3>
              </div>
            </div>

            <div className="form-grid two-col">
              <input
                className="app-input"
                placeholder="Full name"
                value={profileForm.name}
                onChange={(event) => setProfileForm((current) => ({ ...current, name: event.target.value }))}
              />
              <input
                className="app-input"
                placeholder="Email address"
                value={profileForm.email}
                onChange={(event) => setProfileForm((current) => ({ ...current, email: event.target.value }))}
              />
              <input
                className="app-input"
                placeholder="Phone number"
                value={profileForm.contact}
                onChange={(event) => setProfileForm((current) => ({ ...current, contact: event.target.value }))}
              />
              <input
                className="app-input"
                placeholder="Organization"
                value={profileForm.organization}
                onChange={(event) => setProfileForm((current) => ({ ...current, organization: event.target.value }))}
              />
              <input
                className="app-input full-span"
                placeholder="Address"
                value={profileForm.address}
                onChange={(event) => setProfileForm((current) => ({ ...current, address: event.target.value }))}
              />
            </div>

            {statusMessage && <p className="settings-message success">{statusMessage}</p>}

            <button className="button-primary settings-save" onClick={handleProfileSave}>
              Update Admin Profile
            </button>
          </article>

          <article className="form-card">
            <div className="section-title-row">
              <div>
                <span className="app-badge">Security</span>
                <h3>Change password</h3>
              </div>
            </div>

            <div className="form-grid">
              <input
                type="password"
                className="app-input"
                placeholder="Current password"
                value={profileForm.currentPassword}
                onChange={(event) => setProfileForm((current) => ({ ...current, currentPassword: event.target.value }))}
              />
              <input
                type="password"
                className="app-input"
                placeholder="New password"
                value={profileForm.newPassword}
                onChange={(event) => setProfileForm((current) => ({ ...current, newPassword: event.target.value }))}
              />
              <input
                type="password"
                className="app-input"
                placeholder="Confirm new password"
                value={profileForm.confirmPassword}
                onChange={(event) => setProfileForm((current) => ({ ...current, confirmPassword: event.target.value }))}
              />

              {passwordMessage && (
                <p className={`settings-message ${passwordMessage.includes("successfully") ? "success" : "error"}`}>
                  {passwordMessage}
                </p>
              )}

              <button className="button-primary settings-save" onClick={handlePasswordSave}>
                Change Password
              </button>
            </div>
          </article>
        </section>
      )}

      {activeTab === "platform" && (
        <section className="split-grid">
          <article className="form-card">
            <div className="section-title-row">
              <div>
                <span className="app-badge">Workspace</span>
                <h3>Shared defaults</h3>
              </div>
            </div>

            <div className="form-grid two-col">
              <input
                className="app-input"
                placeholder="Platform name"
                value={platformForm.platformName || ""}
                onChange={(event) => setPlatformForm((current) => ({ ...current, platformName: event.target.value }))}
              />
              <input
                className="app-input"
                placeholder="Support email"
                value={platformForm.supportEmail || ""}
                onChange={(event) => setPlatformForm((current) => ({ ...current, supportEmail: event.target.value }))}
              />
              <input
                className="app-input"
                placeholder="Timezone"
                value={platformForm.timezone || ""}
                onChange={(event) => setPlatformForm((current) => ({ ...current, timezone: event.target.value }))}
              />
              <select
                className="app-select"
                value={platformForm.defaultChannel || "WhatsApp"}
                onChange={(event) => setPlatformForm((current) => ({ ...current, defaultChannel: event.target.value }))}
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="SMS">SMS</option>
                <option value="Email">Email</option>
                <option value="All">All</option>
              </select>
              <input
                className="app-input"
                placeholder="Quiet hours"
                value={platformForm.quietHours || ""}
                onChange={(event) => setPlatformForm((current) => ({ ...current, quietHours: event.target.value }))}
              />
            </div>

            {statusMessage && <p className="settings-message success">{statusMessage}</p>}

            <button className="button-primary settings-save" onClick={handlePlatformSave}>
              Save Workspace Settings
            </button>
          </article>

          <article className="insight-card admin-settings-summary">
            <div className="section-title-row">
              <div>
                <span className="app-badge">Current</span>
                <h3>Stored admin settings</h3>
              </div>
            </div>

            <table className="settings-table">
              <tbody>
                <tr>
                  <td>Role</td>
                  <td><strong>{currentUser?.role || "admin"}</strong></td>
                </tr>
                <tr>
                  <td>Platform Name</td>
                  <td><strong>{settings.platformName}</strong></td>
                </tr>
                <tr>
                  <td>Support Email</td>
                  <td><strong>{settings.supportEmail}</strong></td>
                </tr>
                <tr>
                  <td>Timezone</td>
                  <td><strong>{settings.timezone}</strong></td>
                </tr>
                <tr>
                  <td>Default Channel</td>
                  <td><strong>{settings.defaultChannel}</strong></td>
                </tr>
                <tr>
                  <td>Quiet Hours</td>
                  <td><strong>{settings.quietHours}</strong></td>
                </tr>
              </tbody>
            </table>
          </article>
        </section>
      )}
    </div>
  );
}

export default AdminSettings;
