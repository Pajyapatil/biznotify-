import { useState } from "react";
import "../AppPages.css";
import "../Subscription.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faCrown, faEdit, faSave, faTimes } from "@fortawesome/free-solid-svg-icons";
import { useAppContext } from "../../context/AppContext";

function SubscriptionAdmin() {
  const { subscriptionPlans, saveSubscriptionPlanChanges } = useAppContext();
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [message, setMessage] = useState("");

  const handleEdit = (plan) => {
    setEditingPlanId(plan.id);
    setEditForm({
      ...plan,
      featuresString: (plan.features || []).join("\n"),
    });
  };

  const handleSave = async () => {
    const updatedPlan = {
      ...editForm,
      price: Number(editForm.price),
      features: editForm.featuresString
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean),
    };

    delete updatedPlan.featuresString;

    const plans = subscriptionPlans.map((plan) => (plan.id === updatedPlan.id ? updatedPlan : plan));
    const result = await saveSubscriptionPlanChanges(plans);

    if (!result.success) {
      setMessage(result.error || "Unable to save subscription plans");
      return;
    }

    setMessage("Subscription plans saved to the backend.");
    setEditingPlanId(null);
    setEditForm(null);
  };

  const setPopular = async (planId) => {
    const plans = subscriptionPlans.map((plan) => ({
      ...plan,
      popular: plan.id === planId,
    }));
    const result = await saveSubscriptionPlanChanges(plans);
    setMessage(result.success ? "Popular plan updated." : result.error);
  };

  return (
    <div className="app-page subscription-admin-page">
      <section className="app-hero">
        <div>
          <span className="app-badge">Subscription management</span>
          <h1>Manage pricing plans</h1>
          <p>Manage user's subscription plans here.</p>
        </div>
      </section>

      {message && (
        <div className="save-message success">
          <FontAwesomeIcon icon={faCheck} /> {message}
        </div>
      )}

      <section className="plans-grid">
        {subscriptionPlans.map((plan) => (
          <article key={plan.id} className={`plan-card ${plan.popular ? "popular" : ""}`}>
            {editingPlanId === plan.id ? (
              <div className="plan-edit-form">
                <div className="plan-header" style={{ borderColor: editForm.color || "#0ea5e9" }}>
                  <input
                    className="plan-name-input"
                    value={editForm.name}
                    onChange={(event) => setEditForm((current) => ({ ...current, name: event.target.value }))}
                  />
                  <div className="plan-price-input">
                    <span className="currency">$</span>
                    <input
                      className="price-input"
                      type="number"
                      value={editForm.price}
                      onChange={(event) => setEditForm((current) => ({ ...current, price: event.target.value }))}
                    />
                  </div>
                </div>

                <textarea
                  className="features-textarea"
                  rows={8}
                  value={editForm.featuresString}
                  onChange={(event) =>
                    setEditForm((current) => ({ ...current, featuresString: event.target.value }))
                  }
                />

                <input
                  className="color-input"
                  type="color"
                  value={editForm.color || "#0ea5e9"}
                  onChange={(event) => setEditForm((current) => ({ ...current, color: event.target.value }))}
                />

                <div className="edit-actions">
                  <button className="button-primary" onClick={handleSave}>
                    <FontAwesomeIcon icon={faSave} /> Save
                  </button>
                  <button className="ghost-button" onClick={() => setEditingPlanId(null)}>
                    <FontAwesomeIcon icon={faTimes} /> Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                {plan.popular && (
                  <div className="popular-badge">
                    <FontAwesomeIcon icon={faCrown} /> Most Popular
                  </div>
                )}

                <div className="plan-header" style={{ borderColor: plan.color || "#0ea5e9" }}>
                  <h3>{plan.name}</h3>
                  <div className="plan-price">
                    <span className="currency">₹</span>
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

                <div className="plan-actions">
                  <button className="soft-button" onClick={() => handleEdit(plan)}>
                    <FontAwesomeIcon icon={faEdit} /> Edit Plan
                  </button>
                  <button className={`ghost-button ${plan.popular ? "active" : ""}`} onClick={() => setPopular(plan.id)}>
                    {plan.popular ? "Popular" : "Set Popular"}
                  </button>
                </div>
              </>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}

export default SubscriptionAdmin;
