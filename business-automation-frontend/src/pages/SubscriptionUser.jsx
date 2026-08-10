import { useState } from "react";
import "./AppPages.css";
import "./Subscription.css";
import { useAppContext } from "../context/AppContext";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCheck,
  faCheckCircle,
  faCrown,
  faSpinner,
  faTimesCircle,
  faArrowUp,
  faRocket,
  faLock,
} from "@fortawesome/free-solid-svg-icons";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (document.getElementById("razorpay-script")) return resolve(true);
    const s = document.createElement("script");
    s.id = "razorpay-script";
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

// ── Local helper — mirrors hasActiveSubscription in AppContext exactly ─────
// Kept here so this component works independently without importing the helper.
function resolveSubscriptionState(currentPlan) {
  // Pull status and planId from the currentPlan object returned by AppContext
  const status =
    currentPlan?.user?.subscriptionStatus ||
    currentPlan?.subscriptionStatus ||
    "";

  const planId =
    currentPlan?.id ||
    currentPlan?.plan ||
    currentPlan?.user?.subscriptionPlan ||
    null;

  const details =
    currentPlan?.subscriptionDetails ||
    currentPlan?.user?.subscriptionDetails ||
    {};

  const endDate = details.planEndDate ? new Date(details.planEndDate) : null;
  const isExpiredByDate =
    endDate && !isNaN(endDate.getTime()) && endDate < new Date();

  // Genuinely active: status is "active", has a real planId, not past end date
  const isActive =
    status === "active" && !!planId && !isExpiredByDate;

  // Had a plan before but it has now expired
  const isExpired =
    !isActive &&
    !!planId &&
    !!details.planEndDate &&
    isExpiredByDate;

  // Brand-new user: no planId ever set
  const isNew = !planId;

  return { isActive, isExpired, isNew, planId: isActive ? String(planId) : null, details };
}

// ── Component ──────────────────────────────────────────────────────────────
function SubscriptionUser() {
  const {
    subscriptionPlans,
    currentPlan,
    chooseSubscriptionPlan,
    user,
    apiFetch,
  } = useAppContext();

  const [status, setStatus] = useState({ type: "", message: "" });
  const [loadingPlanId, setLoadingPlanId] = useState(null);

  // ── Single derived-state call ─────────────────────────────────────────
  const { isActive, isExpired, isNew, planId: activePlanId, details: subscriptionDetails } =
    resolveSubscriptionState(currentPlan);

  const activePlan = activePlanId
    ? subscriptionPlans.find((p) => String(p.id) === activePlanId)
    : null;

  // For expired state, we still want to show which plan expired
  const expiredPlanId =
    !isActive
      ? String(
          currentPlan?.id ||
          currentPlan?.plan ||
          currentPlan?.user?.subscriptionPlan ||
          ""
        )
      : null;
  const expiredPlan = expiredPlanId
    ? subscriptionPlans.find((p) => String(p.id) === expiredPlanId)
    : null;

  const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString("en-IN") : "Not available";

  // ── Payment flow ──────────────────────────────────────────────────────
  const handleUpgrade = async (plan) => {
    setStatus({ type: "", message: "" });
    setLoadingPlanId(plan.id);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded)
        throw new Error("Failed to load Razorpay. Check your internet connection.");

      const orderRes = await apiFetch("/api/subscription/create-order", {
        method: "POST",
        body: JSON.stringify({
          planId: plan.id,
          userId: user?.id || user?._id,
        }),
      });
      const orderData = await orderRes.json();
      if (!orderData.success)
        throw new Error(orderData.message || "Failed to create order");

      await openRazorpay({ plan, orderData });
    } catch (err) {
      if (err.message !== "Payment cancelled") {
        setStatus({ type: "error", message: err.message || "Payment failed. Please try again." });
      }
    } finally {
      setLoadingPlanId(null);
    }
  };

  const openRazorpay = ({ plan, orderData }) =>
    new Promise((resolve, reject) => {
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "BizNotify",
        description: `${plan.name} Subscription`,
        order_id: orderData.orderId,
        prefill: orderData.prefill || {
          name: user?.name || "",
          email: user?.email || "",
          contact: user?.contact || "",
        },
        theme: { color: plan.color || "#0ea5e9" },
        handler: async (response) => {
          try {
            const verifyRes = await apiFetch("/api/subscription/verify-payment", {
              method: "POST",
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                planId: plan.id,
                userId: user?.id || user?._id,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyData.success)
              throw new Error(verifyData.message || "Verification failed");

            await chooseSubscriptionPlan(plan.id, verifyData);
            setStatus({
              type: "success",
              message: `🎉 You're now on the ${plan.name} plan! All features are unlocked.`,
            });
            resolve();
          } catch (err) {
            reject(err);
          }
        },
        modal: { ondismiss: () => reject(new Error("Payment cancelled")) },
      };
      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (resp) =>
        reject(new Error(resp.error?.description || "Payment failed"))
      );
      rzp.open();
    });

  // ── Button state per plan ─────────────────────────────────────────────
  //
  //  isNew (first login, no plan ever):
  //    ALL 3 plans → "Get Started"  (clickable)
  //
  //  isExpired (had a plan, now ended):
  //    ALL 3 plans → "Renew Plan"   (clickable)
  //
  //  isActive (paid, not expired):
  //    Current plan → "Current Plan" (disabled)
  //    Other 2 plans → "Upgrade Plan" (clickable)
  //
  const getPlanButtonState = (plan) => {
    if (isNew) {
      return { isCurrent: false, isClickable: true, label: "Get Started", icon: faRocket };
    }
    if (isExpired) {
      return { isCurrent: false, isClickable: true, label: "Renew Plan", icon: faArrowUp };
    }
    // isActive
    if (String(plan.id) === activePlanId) {
      return { isCurrent: true, isClickable: false, label: "Current Plan", icon: faCheckCircle };
    }
    return { isCurrent: false, isClickable: true, label: "Upgrade Plan", icon: faArrowUp };
  };

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="app-page subscription-user-page">

      {/* Hero */}
      <section className="app-hero">
        <div>
          <span className="app-badge">Subscription</span>
          <h1>
            {isNew
              ? "Choose your plan to get started"
              : isExpired
              ? "Your plan has expired — renew to continue"
              : "Manage your subscription"}
          </h1>
          <p>
            {isNew
              ? "Pick a plan below to unlock all features of BizNotify."
              : isExpired
              ? "Select any plan below to restore full access to your dashboard."
              : "Review your current billing and upgrade whenever you need more reach."}
          </p>
        </div>
      </section>

      {/* Expired notice */}
      {isExpired && (
        <div className="status-message error" style={{ marginBottom: "20px" }}>
          <FontAwesomeIcon icon={faLock} />
          <span>
            Your <strong>{expiredPlan?.name || expiredPlanId}</strong> plan expired on{" "}
            <strong>{formatDate(subscriptionDetails.planEndDate)}</strong>.
            Choose any plan below to regain full access.
          </span>
        </div>
      )}

      {/* Payment result banner */}
      {status.message && (
        <div
          className={`status-message ${status.type}`}
          style={
            status.type === "error"
              ? { background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444" }
              : {}
          }
        >
          <FontAwesomeIcon icon={status.type === "success" ? faCheckCircle : faTimesCircle} />
          <span>{status.message}</span>
          <button
            className="dismiss-btn"
            onClick={() => setStatus({ type: "", message: "" })}
            aria-label="Dismiss"
          >✕</button>
        </div>
      )}

      {/* Active plan banner — hidden until genuinely active */}
      {isActive && (
        <div className="current-plan-banner">
          <span>Current Plan:</span>
          <strong>{activePlan?.name || activePlanId}</strong>
        </div>
      )}

      {/* Detail cards — only after at least one payment has been made */}
      {(isActive || isExpired) && (
        <section className="subscription-details-grid">
          <article className="subscription-detail-card">
            <span className="app-badge">Subscription info</span>
            <h3>{(isActive ? activePlan : expiredPlan)?.name || "Plan details"}</h3>
            <div className="subscription-detail-list">
              <div className="subscription-detail-row">
                <span>Status</span>
                <strong style={{ color: isActive ? "#10b981" : "#ef4444" }}>
                  {isActive ? "Active" : "Expired"}
                </strong>
              </div>
              <div className="subscription-detail-row">
                <span>Subscribed date</span>
                <strong>{formatDate(subscriptionDetails.subscribedAt)}</strong>
              </div>
              <div className="subscription-detail-row">
                <span>Plan end date</span>
                <strong style={{ color: isExpired ? "#ef4444" : "inherit" }}>
                  {formatDate(subscriptionDetails.planEndDate)}
                </strong>
              </div>
              <div className="subscription-detail-row">
                <span>Billing cycle</span>
                <strong>
                  {subscriptionDetails.billingCycle || activePlan?.period || "month"}
                </strong>
              </div>
            </div>
          </article>

          <article className="subscription-detail-card">
            <span className="app-badge">Billing snapshot</span>
            <h3>Transaction details</h3>
            <div className="subscription-detail-list">
              <div className="subscription-detail-row">
                <span>Transaction ID</span>
                <strong style={{ fontSize: "0.82rem", wordBreak: "break-all" }}>
                  {subscriptionDetails.transactionId || "—"}
                </strong>
              </div>
              <div className="subscription-detail-row">
                <span>Transaction date</span>
                <strong>{formatDate(subscriptionDetails.transactionDate)}</strong>
              </div>
              <div className="subscription-detail-row">
                <span>Amount</span>
                <strong>
                  Rs.{" "}
                  {subscriptionDetails.amount ??
                    activePlan?.price ??
                    expiredPlan?.price ??
                    0}
                </strong>
              </div>
              <div className="subscription-detail-row">
                <span>Previous plan</span>
                <strong style={{ textTransform: "capitalize" }}>
                  {subscriptionDetails.upgradedFrom || "No previous plan"}
                </strong>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Plan cards */}
      <section className="plans-grid user-plans">
        {subscriptionPlans.map((plan) => {
          const { isCurrent, isClickable, label, icon } = getPlanButtonState(plan);
          const isLoadingThis = loadingPlanId === plan.id;
          const anyLoading = !!loadingPlanId;

          return (
            <article
              key={plan.id}
              className={`plan-card ${plan.popular ? "popular" : ""} ${isCurrent ? "current" : ""}`}
            >
              {plan.popular && (
                <div className="popular-badge">
                  <FontAwesomeIcon icon={faCrown} /> Most Popular
                </div>
              )}
              {isCurrent && (
                <div className="current-badge">
                  <FontAwesomeIcon icon={faCheckCircle} /> Current Plan
                </div>
              )}

              <div className="plan-header" style={{ borderColor: plan.color || "#0ea5e9" }}>
                <h3>{plan.name}</h3>
                <div className="plan-price">
                  <span className="currency">Rs.</span>
                  <span className="amount">{plan.price}</span>
                  <span className="period">/{plan.period || "month"}</span>
                </div>
              </div>

              <ul className="plan-features">
                {(plan.features || []).map((feature) => (
                  <li key={feature}>
                    <FontAwesomeIcon icon={faCheck} style={{ color: plan.color || "#0ea5e9" }} />
                    {feature}
                  </li>
                ))}
              </ul>

              <button
                className={`plan-select-btn ${isCurrent ? "current" : ""}`}
                onClick={() => isClickable && !anyLoading && handleUpgrade(plan)}
                disabled={isCurrent || anyLoading}
                style={{
                  background: isCurrent ? "var(--surface-soft)" : plan.color || "#0ea5e9",
                  opacity: anyLoading && !isLoadingThis ? 0.55 : 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "8px",
                  cursor: isCurrent ? "default" : "pointer",
                  color: isCurrent ? "var(--text-secondary)" : "white",
                }}
              >
                {isLoadingThis ? (
                  <><FontAwesomeIcon icon={faSpinner} spin /> Opening payment…</>
                ) : (
                  <><FontAwesomeIcon icon={icon} /> {label}</>
                )}
              </button>
            </article>
          );
        })}
      </section>

      {/* First-time helper note */}
      {isNew && (
        <div className="info-card" style={{ textAlign: "center" }}>
          <p className="info-text">
            <FontAwesomeIcon icon={faLock} style={{ marginRight: "8px", opacity: 0.6 }} />
            All dashboard features are locked until you choose a plan above.
          </p>
        </div>
      )}

    </div>
  );
}

export default SubscriptionUser;
