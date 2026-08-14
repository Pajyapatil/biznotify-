import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import DashboardLayout from "./pages/DashboardLayout";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import SubscriptionAdmin from "./pages/Admin/SubscriptionAdmin";
import AdminSettings from "./pages/Admin/AdminSettings";
import Dashboard from "./pages/Dashboard";
import Contacts from "./pages/Contacts";
import Campaigns from "./pages/Campaigns";
import Schedule from "./pages/Schedule";
import Reports from "./pages/Reports";
import Responses from "./pages/Responses";
import Settings from "./pages/Settings";
import SubscriptionUser from "./pages/SubscriptionUser";
import LandingPage from "./pages/LandingPage";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ContactUs from "./pages/ContactUs";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Notifications from "./pages/Admin/Notifications";
import VerifyEmail from "./pages/VerifyEmail";
import { useAppContext, hasActiveSubscription } from "./context/AppContext";

// ── Loading splash ────────────────────────────────────────────────────────────
const RouteLoader = () => (
  <div
    style={{
      minHeight: "100vh",
      display: "grid",
      placeItems: "center",
      padding: "24px",
      background: "var(--surface-background, #f8fafc)",
      color: "var(--text-primary, #0f172a)",
      fontWeight: 700,
    }}
  >
    Loading workspace...
  </div>
);

// ── Guards ────────────────────────────────────────────────────────────────────

/**
 * Requires the user to be logged in.
 * If adminOnly is true, also requires role === "admin".
 */
const ProtectedRoute = ({ children, adminOnly = false }) => {
  const { currentUser, isLoading } = useAppContext();
  if (isLoading) return <RouteLoader />;
  if (!currentUser) return <Navigate to="/login" replace />;
  if (adminOnly && currentUser.role !== "admin") return <Navigate to="/dashboard" replace />;
  return children;
};

/**
 * Requires the user to be logged in AND have an active subscription.
 * Users without an active plan are redirected to the subscription page.
 * Admins bypass this check entirely.
 */
const SubscriptionRoute = ({ children }) => {
  const { currentUser, isLoading } = useAppContext();
  if (isLoading) return <RouteLoader />;
  if (!currentUser) return <Navigate to="/login" replace />;
  if (!hasActiveSubscription(currentUser)) {
    return <Navigate to="/dashboard/subscription" replace />;
  }
  return children;
};

/**
 * Redirects logged-in users away from public-only pages (login, register, etc.).
 * Users without an active subscription land on /dashboard/subscription.
 * Users with an active subscription land on /dashboard (or /admin for admins).
 */
const PublicRoute = ({ children }) => {
  const { currentUser, isLoading } = useAppContext();
  if (isLoading) return <RouteLoader />;
  if (currentUser) {
    if (currentUser.role === "admin") return <Navigate to="/admin" replace />;
    // Non-admin: send to subscription page if not active, else dashboard
    if (!hasActiveSubscription(currentUser)) return <Navigate to="/dashboard/subscription" replace />;
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

// ── App ───────────────────────────────────────────────────────────────────────
function App() {
  return (
    <>
      <Router>
        <Routes>
          {/* Public pages */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/contact" element={<ContactUs />} />
          <Route path="/verify-email/:token" element={<VerifyEmail />} />

          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
          <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
          <Route path="/reset-password/:token" element={<PublicRoute><ResetPassword /></PublicRoute>} />

          {/* ── User dashboard ── */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            {/*
              /dashboard/subscription is always accessible to logged-in users
              so they can purchase a plan even before they have one.
            */}
            <Route path="subscription" element={<SubscriptionUser />} />

            {/*
              All other dashboard routes require an active subscription.
              SubscriptionRoute redirects back to /dashboard/subscription
              if subscriptionStatus !== "active".
            */}
            <Route index element={<SubscriptionRoute><Dashboard /></SubscriptionRoute>} />
            <Route path="contacts"  element={<SubscriptionRoute><Contacts /></SubscriptionRoute>} />
            <Route path="campaigns" element={<SubscriptionRoute><Campaigns /></SubscriptionRoute>} />
            <Route path="schedule"  element={<SubscriptionRoute><Schedule /></SubscriptionRoute>} />
            <Route path="reports"   element={<SubscriptionRoute><Reports /></SubscriptionRoute>} />
            <Route path="responses" element={<SubscriptionRoute><Responses /></SubscriptionRoute>} />
            <Route path="settings"  element={<SubscriptionRoute><Settings /></SubscriptionRoute>} />
          </Route>

          {/* ── Admin dashboard (no subscription gate) ── */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute adminOnly={true}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboard />} />
            <Route path="subscription" element={<SubscriptionAdmin />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Router>
      <Analytics />
    </>
  );
}

export default App;
