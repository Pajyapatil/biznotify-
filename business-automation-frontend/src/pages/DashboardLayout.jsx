import React, { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import "./DashboardLayout.css";

import {
  faChartLine,
  faBullhorn,
  faFileAlt,
  faGear,
  faReply,
  faCalendar,
  faMoon,
  faSun,
  faUser,
  faShieldHalved,
  faCreditCard,
  faBell,
  faCrown,
  faAddressBook,
  faLock,
  faBars,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { useAppContext, hasActiveSubscription } from "../context/AppContext";

function DashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    currentUser,
    logout,
    themeMode,
    toggleTheme,
    unreadNotifications,
    isLoading,
  } = useAppContext();
  const [openProfile, setOpenProfile] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (!currentUser) {
      navigate("/login");
      return;
    }
    const isAdminPath = location.pathname.startsWith("/admin");
    if (currentUser.role === "admin" && !isAdminPath) {
      navigate("/admin");
    } else if (currentUser.role !== "admin" && isAdminPath) {
      navigate("/dashboard");
    }
  }, [currentUser, isLoading, location.pathname, navigate]);

  const isAdmin = currentUser?.role === "admin";

  // True when user has no active subscription — admins are never locked
  const isLocked = !isAdmin && !hasActiveSubscription(currentUser);

  // nav link definitions ─────────────────────────────────────────────────────
  // locked: true  → show lock icon + dim the item (only while isLocked is true)
  const userLinks = [
    { to: "/dashboard",               label: "Dashboard",    icon: faChartLine,  end: true,  locked: false },
    { to: "/dashboard/contacts",      label: "Contacts",     icon: faAddressBook,            locked: true  },
    { to: "/dashboard/campaigns",     label: "Campaigns",    icon: faBullhorn,               locked: true  },
    { to: "/dashboard/schedule",      label: "Schedule",     icon: faCalendar,               locked: true  },
    { to: "/dashboard/reports",       label: "Reports",      icon: faFileAlt,                locked: true  },
    { to: "/dashboard/responses",     label: "Responses",    icon: faReply,                  locked: true  },
    { to: "/dashboard/subscription",  label: "Subscription", icon: faCrown,                  locked: false },
    { to: "/dashboard/settings",      label: "Settings",     icon: faGear,                   locked: true  },
  ];

  const adminLinks = [
    { to: "/admin",                   label: "Admin",         icon: faShieldHalved, end: true },
    { to: "/admin/subscription",      label: "Subscription",  icon: faCreditCard              },
    {
      to: "/admin/notifications",
      label: "Notifications",
      icon: faBell,
      badge: unreadNotifications > 0 ? unreadNotifications : null,
    },
    { to: "/admin/settings",          label: "Settings",      icon: faGear                    },
  ];

  const links = isAdmin ? adminLinks : userLinks;

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const displayName  = currentUser?.name  || "User";
  const displayEmail = currentUser?.email || "";
  const displayRole  = isAdmin ? "Admin" : "User";

  return (
    <div className="layout">
      {/* ── Sidebar ── */}
      <button
        type="button"
        className="menu-toggle"
        onClick={() => setSidebarOpen((current) => !current)}
        aria-label={sidebarOpen ? "Close dashboard menu" : "Open dashboard menu"}
        aria-expanded={sidebarOpen}
      >
        <FontAwesomeIcon icon={sidebarOpen ? faXmark : faBars} />
      </button>

      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close dashboard menu"
        />
      )}

      <div className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="logo-wrap">
          <div className="logo-mark">B</div>
          <div>
            <h2 className="logo">BizNotify</h2>
            <p>Messaging workspace</p>
          </div>
        </div>

        <nav>
          {links.map((link) => {
            // A link is visually locked only when the global isLocked flag is
            // true AND this specific link is marked locked: true
            const showLock = isLocked && link.locked;

            return (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end || false}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  [isActive ? "active" : "", showLock ? "nav-item-locked" : ""]
                    .filter(Boolean)
                    .join(" ")
                }
      
              >
                <FontAwesomeIcon icon={link.icon} />
                <span>{link.label}</span>

                {/* Notification badge (admin only) */}
                {link.badge && (
                  <span className="nav-badge">{link.badge}</span>
                )}

                {/* Lock icon — only while subscription is inactive */}
                {showLock && (
                  <FontAwesomeIcon
                    icon={faLock}
                    className="nav-lock-icon"
                    title="Requires an active subscription"
                  />
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* ── Main content ── */}
      <div className="content">
        <div className="topbar">
          <div className="topbar-user">
            <strong>{displayName}</strong>
            <span>{displayRole}</span>
          </div>

          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${themeMode === "dark" ? "light" : "dark"} mode`}
          >
            <FontAwesomeIcon icon={themeMode === "dark" ? faSun : faMoon} />
          </button>

          <div
            className="profile"
            onClick={() => setOpenProfile(!openProfile)}
          >
            <div className="avatar">
              <FontAwesomeIcon icon={faUser} />
            </div>

            {openProfile && (
              <div className="dropdown">
                <p>{displayEmail}</p>
                <p onClick={handleLogout}>Logout</p>
              </div>
            )}
          </div>
        </div>

        <div className="page">
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export default DashboardLayout;
