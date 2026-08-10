import "./AppPages.css";
import "./Dashboard.css";
import { useAppContext } from "../context/AppContext";
import { useState, useMemo } from "react";

// ── Helpers ───────────────────────────────────────────────────────────────────

// Robust userId comparison — handles ObjectId objects, strings, and nested _id
const sameId = (a, b) => {
  if (!a || !b) return false;
  const str = (v) => (typeof v === "object" ? String(v?._id ?? v?.id ?? v) : String(v));
  return str(a) === str(b);
};

const getScopedItems = (items, userId, isAdmin) =>
  isAdmin ? items : items.filter((item) => sameId(item.userId, userId));

const formatPercent = (value) =>
  isNaN(value) ? "0.0%" : `${Number(value).toFixed(1)}%`;

// Best available date from a record
const recordDate = (item) =>
  item.sentAt || item.updatedAt || item.createdAt || item.date || null;

const toDateKey = (raw) => {
  if (!raw) return null;
  try { return new Date(raw).toISOString().slice(0, 10); }
  catch { return null; }
};

const getScheduleDateTime = (date, time) => {
  if (!date || !time) return new Date(0);
  const match = String(time).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return new Date(`${date}T${time}`);
  let h = Number(match[1]);
  const m = match[2];
  const mer = match[3].toUpperCase();
  if (mer === "PM" && h !== 12) h += 12;
  if (mer === "AM" && h === 12) h = 0;
  return new Date(`${date}T${String(h).padStart(2, "0")}:${m}:00`);
};

// Build N-day activity buckets using the best available date field
const buildActivity = (campaigns, schedules, days) => {
  const today = new Date();
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(today);
    day.setDate(today.getDate() - (days - 1 - i));
    const key   = day.toISOString().slice(0, 10);
    const label = days <= 7
      ? day.toLocaleDateString("en-US", { weekday: "short" })
      : day.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

    const campaignCount = campaigns.filter((c) => toDateKey(recordDate(c)) === key).length;
    const scheduleCount = schedules.filter((s) => toDateKey(recordDate(s)) === key).length;
    return { label, key, total: campaignCount + scheduleCount, campaignCount, scheduleCount };
  });
};

// ── Component ─────────────────────────────────────────────────────────────────
function Dashboard() {
  const { currentUser, contacts, campaigns, schedules, users, inquiries } =
    useAppContext();

  const [period, setPeriod] = useState("7");
  const days = Number(period);

  const isAdmin = currentUser?.role === "admin";
  const uid     = currentUser?.id || currentUser?._id || "";

  // ── Scoped to current user ────────────────────────────────────────────────
  const scopedContacts  = useMemo(() => getScopedItems(contacts,  uid, isAdmin), [contacts,  uid, isAdmin]);
  const scopedCampaigns = useMemo(() => getScopedItems(campaigns, uid, isAdmin), [campaigns, uid, isAdmin]);
  const scopedSchedules = useMemo(() => getScopedItems(schedules, uid, isAdmin), [schedules, uid, isAdmin]);

  // ── Period cutoff ─────────────────────────────────────────────────────────
  const periodStart = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - (days - 1));
    d.setHours(0, 0, 0, 0);
    return d;
  }, [days]);

  const inPeriod = (item) => {
    const d = recordDate(item);
    return d ? new Date(d) >= periodStart : false;
  };

  const periodCampaigns = useMemo(() => scopedCampaigns.filter(inPeriod), [scopedCampaigns, periodStart]);
  const periodSchedules = useMemo(() => scopedSchedules.filter(inPeriod), [scopedSchedules, periodStart]);

  // ── Core metrics (period-scoped) ──────────────────────────────────────────
  const sentCampaigns   = useMemo(() => periodCampaigns.filter((c) => c.status === "sent"),      [periodCampaigns]);
  const sentSchedules   = useMemo(() => periodSchedules.filter((s) => s.status === "sent"),      [periodSchedules]);
  const failedCampaigns = useMemo(() => periodCampaigns.filter((c) => c.status === "failed"),    [periodCampaigns]);
  const failedSchedules = useMemo(() => periodSchedules.filter((s) => s.status === "failed"),    [periodSchedules]);
  const upcomingJobs    = useMemo(() => scopedSchedules.filter((s) => s.status === "scheduled"), [scopedSchedules]);

  // Audience reached = sum of audienceSize on all sent items (campaigns + schedules)
  const sentAudience = useMemo(() => {
    const c  = sentCampaigns.reduce((s, x) => s + (x.audienceSize || 0), 0);
    const sc = sentSchedules.reduce((s, x) => s + (x.audienceSize || 0), 0);
    return c + sc;
  }, [sentCampaigns, sentSchedules]);

  const totalSent   = sentCampaigns.length + sentSchedules.length;
  const totalFailed = failedCampaigns.length + failedSchedules.length;
  const totalItems  = periodCampaigns.length + periodSchedules.length;
  const deliveryHealth = totalItems > 0 ? (totalSent / totalItems) * 100 : 0;

  // ── Activity chart ────────────────────────────────────────────────────────
  const activity   = useMemo(() => buildActivity(scopedCampaigns, scopedSchedules, days), [scopedCampaigns, scopedSchedules, days]);
  const maxActivity = Math.max(...activity.map((b) => b.total), 1);
  const hasActivity = activity.some((b) => b.total > 0);

  // ── Channel summary (period-scoped, only channels with data) ──────────────
  const channelSummary = useMemo(() => {
    return ["WhatsApp", "SMS", "Email", "All"]
      .map((ch) => {
        const chCampaigns = periodCampaigns.filter((c) => c.channel === ch);
        const chSchedules = periodSchedules.filter((s) => s.channel === ch);
        const total = chCampaigns.length + chSchedules.length;
        const sent  =
          chCampaigns.filter((c) => c.status === "sent").length +
          chSchedules.filter((s) => s.status === "sent").length;
        const rate = total > 0 ? formatPercent((sent / total) * 100) : "0.0%";
        const insight = {
          WhatsApp: "Best for high-intent, conversational outreach.",
          SMS:      "Works well for urgent reminders and alerts.",
          Email:    "Great for detailed promotions and replies.",
          All:      "Combined channel campaigns from one composer.",
        }[ch];
        return { channel: ch, total, sent, rate, insight };
      })
      .filter((c) => c.total > 0); // only show channels that have actual data
  }, [periodCampaigns, periodSchedules]);

  // ── Recent campaigns & upcoming schedules ─────────────────────────────────
  const recentCampaigns = useMemo(
    () =>
      [...scopedCampaigns]
        .sort((a, b) => new Date(recordDate(b)) - new Date(recordDate(a)))
        .slice(0, 5),
    [scopedCampaigns]
  );

  const upcomingSchedules = useMemo(
    () =>
      [...scopedSchedules]
        .sort((a, b) => getScheduleDateTime(a.date, a.time) - getScheduleDateTime(b.date, b.time))
        .slice(0, 5),
    [scopedSchedules]
  );

  // ── Metrics cards ─────────────────────────────────────────────────────────
  const metrics = [
    {
      label:  isAdmin ? "Total Users"      : "Campaigns",
      value:  isAdmin ? users.length       : scopedCampaigns.length,
      detail: isAdmin ? "Registered accounts on the platform" : "Saved across all channels",
    },
    {
      label:  "Contacts",
      value:  scopedContacts.length,
      detail: isAdmin ? "Audience records across workspaces" : "Reachable audience in your workspace",
    },
    {
      label:  "Scheduled Jobs",
      value:  upcomingJobs.length,
      detail: "Queued items waiting for delivery",
    },
    {
      label:  isAdmin ? "Landing Inquiries" : "Audience Reached",
      value:  isAdmin ? inquiries.length    : sentAudience.toLocaleString(),
      detail: isAdmin
        ? "Messages submitted from the public contact form"
        : "Total sent audience from completed campaigns",
    },
  ];

  // ── Insight cards ─────────────────────────────────────────────────────────
  const insights = [
    {
      label: "Delivery health",
      value: formatPercent(deliveryHealth),
      trend: `${totalSent} sent of ${totalItems} total in last ${days} days`,
    },
    {
      label: "Audience reached",
      value: sentAudience.toLocaleString(),
      trend: `${sentCampaigns.length} campaigns + ${sentSchedules.length} schedules delivered`,
    },
    {
      label: "Failed deliveries",
      value: String(totalFailed),
      trend: `${failedCampaigns.length} campaigns + ${failedSchedules.length} schedules failed`,
    },
  ];

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="app-page dashboard-page">

      {/* Hero */}
      <section className="app-hero">
        <div>
          <span className="app-badge">Live workspace overview</span>
          <h1>{isAdmin ? "Platform dashboard" : "Campaign dashboard"}</h1>
          <p>
            {isAdmin
              ? "Track users, audience growth, campaigns, schedules, and landing page inquiries."
              : "See live campaign, audience, and scheduling data filtered by the selected period."}
          </p>
        </div>

        <div className="app-actions">
          <div className="period-selectors">
            <select
              className="app-select"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="7">Last 7 days</option>
            </select>
          </div>
          <div className="dashboard-highlight-card">
            <span>Delivery health</span>
            <strong>{formatPercent(deliveryHealth)}</strong>
            <small>{totalSent} sent · {totalFailed} failed</small>
          </div>
        </div>
      </section>

      {/* Metric cards */}
      <section className="metrics-grid">
        {metrics.map((m) => (
          <article key={m.label} className="metric-card">
            <span>{m.label}</span>
            <strong>{m.value}</strong>
            <small>{m.detail}</small>
          </article>
        ))}
      </section>

      {/* Activity chart + Insights */}
      <section className="table-grid">

        {/* Activity chart */}
        <article className="list-card">
          <div className="section-title-row">
            <div>
              <span className="app-badge">Activity</span>
              <h3>Last {days} days — campaigns &amp; schedules</h3>
            </div>
            <span className="muted-text">By creation / activity date</span>
          </div>

          {hasActivity ? (
            <div className="dashboard-chart-scroll">
              <div
                className="mini-chart dashboard-mini-chart"
                style={{ minWidth: days <= 7 ? "100%" : `${days * 56}px` }}
              >
                {activity.map((bar) => (
                  <div key={bar.key} className="mini-chart-bar">
                    <div
                      className="mini-chart-fill"
                      style={{ height: `${Math.max(6, (bar.total / maxActivity) * 160)}px` }}
                      title={`${bar.label}: ${bar.total} items (${bar.campaignCount} campaigns, ${bar.scheduleCount} schedules)`}
                    />
                    <span>{bar.label}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="dash-empty">
              <p>No campaign or schedule activity in the last {days} days.</p>
            </div>
          )}
        </article>

        {/* Insights */}
        <article className="insight-card">
          <div className="section-title-row">
            <div>
              <span className="app-badge">Signals</span>
              <h3>Live delivery insights</h3>
            </div>
          </div>
          <div className="insight-list">
            {insights.map((item) => (
              <article key={item.label}>
                <div className="insight-stat">
                  <strong>{item.value}</strong>
                  <span className={`status-chip ${item.label === "Failed deliveries" && totalFailed > 0 ? "error" : "success"}`}>
                    {item.label}
                  </span>
                </div>
                <small>{item.trend}</small>
              </article>
            ))}
          </div>
        </article>
      </section>

      {/* Bottom cards */}
      <section className="content-grid dashboard-content-grid">

        {/* Recent campaigns */}
        <article className="list-card">
          <div className="section-title-row">
            <div>
              <span className="app-badge">Recent campaigns</span>
              <h3>Latest saved work</h3>
            </div>
          </div>
          <div className="list-stack dashboard-scroll-stack">
            {recentCampaigns.length === 0 ? (
              <div className="list-item">
                <h4>No campaigns yet</h4>
                <p>Create a campaign to see live performance cards here.</p>
              </div>
            ) : (
              recentCampaigns.map((c) => (
                <div key={c.id} className="list-item">
                  <div className="item-row">
                    <h4>{c.name}</h4>
                    <span className="channel-chip">{c.channel}</span>
                  </div>
                  <p style={{ margin: "4px 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                    {c.message?.length > 80 ? `${c.message.slice(0, 80)}…` : c.message}
                  </p>
                  <small>
                    Status: <strong>{c.status}</strong> · Audience: {c.audienceSize || 0}
                  </small>
                </div>
              ))
            )}
          </div>
        </article>

        {/* Upcoming schedules */}
        <article className="list-card">
          <div className="section-title-row">
            <div>
              <span className="app-badge">Schedules</span>
              <h3>Upcoming planned sends</h3>
            </div>
          </div>
          <div className="list-stack dashboard-scroll-stack">
            {upcomingSchedules.length === 0 ? (
              <div className="list-item">
                <h4>No scheduled jobs</h4>
                <p>Once you schedule a campaign it will appear here.</p>
              </div>
            ) : (
              upcomingSchedules.map((s) => (
                <div key={s.id} className="list-item">
                  <div className="item-row">
                    <h4>{s.title}</h4>
                    <span className="status-chip active">{s.channel}</span>
                  </div>
                  <p style={{ margin: "4px 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                    {s.message?.length > 80 ? `${s.message.slice(0, 80)}…` : s.message}
                  </p>
                  <small>
                    {s.date} at {s.time} · Status: <strong>{s.status}</strong>
                  </small>
                </div>
              ))
            )}
          </div>
        </article>

        {/* Channel performance */}
        <article className="list-card">
          <div className="section-title-row">
            <div>
              <span className="app-badge">Channels</span>
              <h3>Channel performance</h3>
            </div>
          </div>
          <div className="list-stack">
            {channelSummary.length === 0 ? (
              <div className="list-item">
                <h4>No channel data yet</h4>
                <p>Create and send campaigns to see channel breakdowns here.</p>
              </div>
            ) : (
              channelSummary.map((ch) => (
                <div key={ch.channel} className="list-item">
                  <div className="item-row">
                    <h4>{ch.channel}</h4>
                    <span className="status-chip success">{ch.rate} sent</span>
                  </div>
                  <p style={{ margin: "4px 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                    {ch.insight}
                  </p>
                  <small>
                    {ch.total} item(s) · {ch.sent} sent
                  </small>
                </div>
              ))
            )}
          </div>
        </article>
      </section>
    </div>
  );
}

export default Dashboard;
