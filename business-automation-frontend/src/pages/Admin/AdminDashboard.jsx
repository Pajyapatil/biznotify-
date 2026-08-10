import { useState } from "react";
import "../AppPages.css";
import "./AdminDashboard.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faSearch,
  faToggleOff,
  faToggleOn,
  faTrashCan,
  faUserCheck,
  faUserShield,
  faUserSlash,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { useAppContext } from "../../context/AppContext";

function AdminDashboard() {
  const {
    users,
    updateManagedUser,
    deleteManagedUser,
  } = useAppContext();
  const [searchTerm, setSearchTerm] = useState("");
  const [message, setMessage] = useState("");

  const filteredUsers = users.filter((user) =>
    [user.name, user.email, user.organization]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const stats = {
    total: users.length,
    active: users.filter((user) => user.status !== "inactive").length,
    inactive: users.filter((user) => user.status === "inactive").length,
    subscribed: users.filter((user) => user.subscriptionStatus === "active").length,
  };

  const toggleStatus = async (user) => {
    const nextStatus = user.status === "inactive" ? "active" : "inactive";
    const result = await updateManagedUser(user.id, { status: nextStatus });
    setMessage(result.success ? `${user.name} updated successfully.` : result.error);
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Delete ${user.name}?`)) {
      return;
    }

    const result = await deleteManagedUser(user.id);
    setMessage(result.success ? `${user.name} deleted successfully.` : result.error);
  };

  return (
    <div className="app-page admin-page">
      <section className="app-hero">
        <div>
          <span className="app-badge">
            <FontAwesomeIcon icon={faUserShield} /> Admin command center
          </span>
          <h1>Platform administration</h1>
          <p>Manage users and monitor the live information.</p>
        </div>
      </section>

      {message && <p className="form-message success-text">{message}</p>}

      <div className="admin-stats-grid">
        <article className="admin-stat-card">
          <div className="stat-header">
            <div className="stat-icon" style={{ background: "linear-gradient(135deg, #2563eb, #1d4ed8)" }}>
              <FontAwesomeIcon icon={faUsers} />
            </div>
            <h3>Total Users</h3>
          </div>
          <div className="stat-value">{stats.total}</div>
          <div className="stat-description">All registered users</div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-header">
            <div className="stat-icon" style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}>
              <FontAwesomeIcon icon={faUserCheck} />
            </div>
            <h3>Active</h3>
          </div>
          <div className="stat-value">{stats.active}</div>
          <div className="stat-description">Accounts currently enabled</div>
        </article>

        <article className="admin-stat-card">
          <div className="stat-header">
            <div className="stat-icon" style={{ background: "linear-gradient(135deg, #ef4444, #dc2626)" }}>
              <FontAwesomeIcon icon={faUserSlash} />
            </div>
            <h3>Inactive</h3>
          </div>
          <div className="stat-value">{stats.inactive}</div>
          <div className="stat-description">Accounts currently disabled</div>
        </article>
      </div>
      <div className="admin-content-grid">
        <article className="admin-card admin-card-full">
          <div className="admin-card-header">
            <h3>
              <FontAwesomeIcon icon={faUsers} /> User management
            </h3>
          </div>

          <div className="table-toolbar">
            <div className="search-wrapper">
              <FontAwesomeIcon icon={faSearch} className="search-icon" />
              <input
                className="search-input"
                placeholder="Search by name, email, or organization..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
            </div>
          </div>

          <div className="users-table-wrapper">
            <table className="users-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Organization</th>
                  <th>Status</th>
                  <th>Subscription</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="7">
                      <div className="empty-state">
                        <FontAwesomeIcon icon={faUsers} />
                        <p>No users found</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className={user.status === "inactive" ? "inactive-row" : ""}>
                      <td>
                        <div className="user-info">
                          <div className="user-avatar">{user.name?.charAt(0)?.toUpperCase() || "U"}</div>
                          <strong>{user.name}</strong>
                        </div>
                      </td>
                      <td>{user.email}</td>
                      <td>
                        <span className={`user-role-badge ${user.role}`}>{user.role}</span>
                      </td>
                      <td>{user.organization || "-"}</td>
                      <td>
                        <span className={`user-status-badge ${user.status === "inactive" ? "inactive" : "active"}`}>
                          {user.status === "inactive" ? "Inactive" : "Active"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`user-status-badge ${
                            user.subscriptionStatus === "active" ? "active" : "inactive"
                          }`}
                        >
                          {user.subscriptionPlan || "basic"}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button className="soft-button" onClick={() => toggleStatus(user)}>
                            <FontAwesomeIcon icon={user.status === "inactive" ? faToggleOn : faToggleOff} />
                          </button>
                          <button className="danger-button" onClick={() => handleDelete(user)}>
                            <FontAwesomeIcon icon={faTrashCan} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    </div>
  );
}
export default AdminDashboard;