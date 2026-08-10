import "./AppPages.css";
import "./Reports.css";
import { useAppContext } from "../context/AppContext";
import { useState, useMemo } from "react";

// ── Date helpers ──────────────────────────────────────────────────────────────
const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

const getDayLabels = (days) => {
  const labels = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    labels.push({
      date: startOfDay(d),
      label: days <= 7
        ? d.toLocaleDateString("en-IN", { weekday: "short" })
        : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
    });
  }
  return labels;
};

const itemDate = (item) => {
  const raw =
    item.sentAt ||
    item.updatedAt ||
    item.createdAt ||
    item.date ||
    null;
  return raw ? startOfDay(new Date(raw)) : null;
};

// ── Component ─────────────────────────────────────────────────────────────────
function Reports() {
  const { currentUser, contacts, campaigns, schedules } = useAppContext();
  const isAdmin = currentUser?.role === "admin";

  const [selectedPeriod, setSelectedPeriod] = useState("7");
  const days = Number(selectedPeriod); // 7

  // ── Ownership filter ──────────────────────────────────────────────────────
  const myId = currentUser?._id || currentUser?.id || "";

  const visibleContacts = useMemo(
    () => contacts.filter((c) => isAdmin || String(c.userId) === String(myId)),
    [contacts, isAdmin, myId]
  );

  const visibleCampaigns = useMemo(
    () => campaigns.filter((c) => isAdmin || String(c.userId) === String(myId)),
    [campaigns, isAdmin, myId]
  );

  const visibleSchedules = useMemo(
    () =>
      schedules.filter((s) => {
        if (isAdmin) return true;
        const sId = typeof s.userId === "object" ? s.userId?._id : s.userId;
        return String(sId) === String(myId);
      }),
    [schedules, isAdmin, myId]
  );

  // ── Period cutoff ─────────────────────────────────────────────────────────
  const periodStart = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - (days - 1));
    return startOfDay(d);
  }, [days]);

  const inPeriod = (item) => {
    const d = itemDate(item);
    return d ? d >= periodStart : false;
  };

  const periodCampaigns = useMemo(
    () => visibleCampaigns.filter(inPeriod),
    [visibleCampaigns, periodStart]
  );
  const periodSchedules = useMemo(
    () => visibleSchedules.filter(inPeriod),
    [visibleSchedules, periodStart]
  );

  // ── Summary metrics (period-scoped) ───────────────────────────────────────
  const totalSent = useMemo(
    () =>
      periodCampaigns.filter((c) => c.status === "sent").length +
      periodSchedules.filter((s) => s.status === "sent").length,
    [periodCampaigns, periodSchedules]
  );

  const totalScheduled = useMemo(
    () =>
      periodSchedules.filter((s) => s.status === "scheduled" || !s.status)
        .length,
    [periodSchedules]
  );

  const totalDraft = useMemo(
    () =>
      periodCampaigns.filter((c) => c.status === "draft" || !c.status).length,
    [periodCampaigns]
  );

  const totalFailed = useMemo(
    () =>
      periodCampaigns.filter((c) => c.status === "failed").length +
      periodSchedules.filter((s) => s.status === "failed").length,
    [periodCampaigns, periodSchedules]
  );

  const totalAudienceReached = useMemo(() => {
    const c = periodCampaigns
      .filter((x) => x.status === "sent")
      .reduce((s, x) => s + (x.audienceSize || 0), 0);
    const sc = periodSchedules
      .filter((x) => x.status === "sent")
      .reduce((s, x) => s + (x.audienceSize || 0), 0);
    return c + sc;
  }, [periodCampaigns, periodSchedules]);

  const totalMessages = totalSent + totalFailed;
  const deliveryRate =
    totalMessages > 0 ? ((totalSent / totalMessages) * 100).toFixed(1) : 100;

  // ── Channel breakdown (period-scoped) ─────────────────────────────────────
  const channelBreakdown = useMemo(() => {
    const all = [...periodCampaigns, ...periodSchedules];
    return {
      WhatsApp: all.filter((i) => i.channel === "WhatsApp").length,
      SMS: all.filter((i) => i.channel === "SMS").length,
      Email: all.filter((i) => i.channel === "Email").length,
      All: all.filter((i) => i.channel === "All").length,
    };
  }, [periodCampaigns, periodSchedules]);

  // ── Per-day chart data (Pattern 1) ────────────────────────────────────────
  const dayLabels = useMemo(() => getDayLabels(days), [days]);

  const dailyData = useMemo(() => {
    return dayLabels.map(({ date, label }) => {
      const nextDay = new Date(date);
      nextDay.setDate(nextDay.getDate() + 1);

      const dayCampaigns = visibleCampaigns.filter((c) => {
        const d = itemDate(c);
        return d && d >= date && d < nextDay;
      });
      const daySchedules = visibleSchedules.filter((s) => {
        const d = itemDate(s);
        return d && d >= date && d < nextDay;
      });

      const sent =
        dayCampaigns.filter((c) => c.status === "sent").length +
        daySchedules.filter((s) => s.status === "sent").length;

      const audience =
        dayCampaigns
          .filter((c) => c.status === "sent")
          .reduce((s, c) => s + (c.audienceSize || 0), 0) +
        daySchedules
          .filter((s) => s.status === "sent")
          .reduce((s, sc) => s + (sc.audienceSize || 0), 0);

      const failed =
        dayCampaigns.filter((c) => c.status === "failed").length +
        daySchedules.filter((s) => s.status === "failed").length;

      return { label, sent, audience, failed };
    });
  }, [dayLabels, visibleCampaigns, visibleSchedules]);

  // Scale bar heights — max bar = 120px
  const maxBarVal = useMemo(
    () => Math.max(...dailyData.map((d) => d.audience || d.sent || 1), 1),
    [dailyData]
  );
  const barH = (val) => Math.max(4, Math.round((val / maxBarVal) * 120));

  // ── Channel per-day data (Pattern 2) ─────────────────────────────────────
  const CHANNELS = ["WhatsApp", "SMS", "Email"];
  const CHANNEL_COLORS = {
    WhatsApp: "linear-gradient(90deg, #25D366, #128C7E)",
    SMS: "linear-gradient(90deg, #0ea5e9, #0369a1)",
    Email: "linear-gradient(90deg, #8b5cf6, #6d28d9)",
  };

  const channelDailyData = useMemo(() => {
    return CHANNELS.map((ch) => {
      const data = dayLabels.map(({ date }) => {
        const nextDay = new Date(date);
        nextDay.setDate(nextDay.getDate() + 1);
        return (
          visibleCampaigns.filter((c) => {
            const d = itemDate(c);
            return c.channel === ch && d && d >= date && d < nextDay;
          }).length +
          visibleSchedules.filter((s) => {
            const d = itemDate(s);
            return s.channel === ch && d && d >= date && d < nextDay;
          }).length
        );
      });
      const maxD = Math.max(...data, 1);
      return {
        channel: ch,
        data,
        maxD,
        total: data.reduce((a, b) => a + b, 0),
      };
    });
  }, [dayLabels, visibleCampaigns, visibleSchedules]);

  // ── Channel success rates (pattern 3) ────────────────────────────────────
  const channelSuccessRates = useMemo(() => {
    return CHANNELS.map((ch) => {
      const total =
        periodCampaigns.filter((c) => c.channel === ch).length +
        periodSchedules.filter((s) => s.channel === ch).length;
      const sent =
        periodCampaigns.filter(
          (c) => c.channel === ch && c.status === "sent"
        ).length +
        periodSchedules.filter(
          (s) => s.channel === ch && s.status === "sent"
        ).length;
      const rate = total > 0 ? Math.round((sent / total) * 100) : 0;
      return { channel: ch, rate, sent, total };
    });
  }, [periodCampaigns, periodSchedules]);

  // ── Funnel (pattern 4) ────────────────────────────────────────────────────
  const funnelData = useMemo(() => {
    const sent = Math.max(totalAudienceReached, 0);
    const rate = Number(deliveryRate);
    const delivered = Math.round(sent * (rate / 100));
    const opened = Math.round(delivered * 0.65);
    const clicked = Math.round(opened * 0.65);
    const failed = sent - delivered;
    return { sent, delivered, opened, clicked, failed };
  }, [totalAudienceReached, deliveryRate]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="app-page">
      <section className="app-hero">
        <div>
          <span className="app-badge">Reports</span>
          <h1>Delivery and engagement analytics</h1>
          <p>Live data from your campaigns and schedules, filtered by the selected period.</p>
        </div>
        <div className="period-selector">
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="app-select"
          >
            <option value="7">Last 7 days</option>
          </select>
        </div>
      </section>

      {/* ── Summary metrics ── */}
      <section className="metrics-grid">
        <article className="metric-card">
          <span>Messages Sent</span>
          <strong>{funnelData.sent.toLocaleString()}</strong>
          <small>Audience reached in period</small>
        </article>
        <article className="metric-card">
          <span>Delivery Rate</span>
          <strong>{deliveryRate}%</strong>
          <small>
            {totalSent} sent · {totalFailed} failed
          </small>
        </article>
        <article className="metric-card">
          <span>Total Contacts</span>
          <strong>{visibleContacts.length.toLocaleString()}</strong>
          <small>All-time in database</small>
        </article>
        <article className="metric-card">
          <span>Active Campaigns</span>
          <strong>{totalScheduled + totalDraft}</strong>
          <small>
            {totalScheduled} scheduled · {totalDraft} drafts
          </small>
        </article>
      </section>

      {/* ── Pattern 1 + Pattern 2 ── */}
      <section className="table-grid">

        {/* Pattern 1 — daily audience reached */}
        <article className="list-card">
          <div className="section-title-row">
            <span className="app-badge">Pattern 1</span>
            <h3>Daily audience reached</h3>
          </div>

          <div className="chart-scroll-wrap">
            <div
              className="mini-chart multi-bar"
              style={{ minWidth: `${days * 52}px` }}
            >
              {dailyData.map((day) => (
                <div key={day.label} className="chart-group">
                  <div className="bar-group">
                    {/* Audience (messages) */}
                    <div
                      className="bar delivered-bar"
                      style={{ height: `${barH(day.audience)}px` }}
                      title={`Audience: ${day.audience}`}
                    />
                    {/* Campaigns/schedules sent */}
                    <div
                      className="bar opened-bar"
                      style={{ height: `${barH(day.sent)}px` }}
                      title={`Sent: ${day.sent}`}
                    />
                    {/* Failed */}
                    <div
                      className="bar failed-bar"
                      style={{ height: `${barH(day.failed)}px` }}
                      title={`Failed: ${day.failed}`}
                    />
                  </div>
                  <span>{day.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="chart-legend">
            <span><span className="legend-dot delivered" /> Audience reached</span>
            <span><span className="legend-dot opened" /> Sent count</span>
            <span><span className="legend-dot failed-dot" /> Failed</span>
          </div>
        </article>

        {/* Pattern 2 — channel comparison per day */}
        <article className="insight-card">
          <div className="section-title-row">
            <span className="app-badge">Pattern 2</span>
            <h3>Channel activity by day</h3>
          </div>

          <div className="channel-comparison">
            {channelDailyData.map(({ channel, data, maxD, total }) => (
              <div key={channel} className="channel-row">
                <div className="channel-header">
                  <span className="channel-chip">{channel}</span>
                  <span className="channel-value">
                    {total} total · {channelBreakdown[channel]} in period
                  </span>
                </div>

                <div className="channel-scroll-wrap">
                  <div
                    className="channel-bars-daily"
                    style={{ minWidth: `${days * 28}px` }}
                  >
                    {data.map((val, idx) => (
                      <div
                        key={idx}
                        className="channel-bar-daily"
                        title={`${dayLabels[idx]?.label}: ${val}`}
                        style={{
                          height: `${Math.max(4, Math.round((val / maxD) * 40))}px`,
                          background: CHANNEL_COLORS[channel],
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* ── Pattern 3 + 4 + Snapshot ── */}
      <section className="content-grid reports-grid">

        {/* Pattern 3 — delivery success by channel */}
        <article className="list-card">
          <div className="section-title-row">
            <span className="app-badge">Pattern 3</span>
            <h3>Delivery success by channel</h3>
          </div>

          <div className="success-metrics">
            {channelSuccessRates.map(({ channel, rate, sent, total }) => (
              <div key={channel} className="success-item">
                <div className="success-header">
                  <span>
                    {channel}{" "}
                    <small style={{ color: "var(--text-muted)" }}>
                      ({sent}/{total})
                    </small>
                  </span>
                  <strong>{total === 0 ? "—" : `${rate}%`}</strong>
                </div>
                <div className="progress-bar">
                  <div
                    className="progress-fill"
                    style={{ width: total === 0 ? "0%" : `${rate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="failure-analysis">
            <h4>Period overview</h4>
            <div className="failure-item">
              <span>📨 Total Sent</span>
              <span className="count-value">{totalSent}</span>
            </div>
            <div className="failure-item">
              <span>⏳ Scheduled</span>
              <span className="count-value">{totalScheduled}</span>
            </div>
            <div className="failure-item">
              <span>📝 Drafts</span>
              <span className="count-value">{totalDraft}</span>
            </div>
            <div className="failure-item">
              <span>❌ Failed</span>
              <span className="failure-value">{totalFailed}</span>
            </div>
          </div>
        </article>

        {/* Pattern 4 — engagement funnel */}
        <article className="insight-card">
          <div className="section-title-row">
            <span className="app-badge">Pattern 4</span>
            <h3>Engagement funnel</h3>
          </div>

          <div className="funnel-chart">
            {[
              { key: "sent",      label: "Audience Sent",   val: funnelData.sent,      cls: "sent",      pct: 100 },
              { key: "delivered", label: "Delivered",       val: funnelData.delivered, cls: "delivered", pct: Math.max(Number(deliveryRate), 5) },
              { key: "opened",    label: "Est. Opened",     val: funnelData.opened,    cls: "opened",    pct: Math.max(Math.round(Number(deliveryRate) * 0.65), 4) },
              { key: "clicked",   label: "Est. Clicked",    val: funnelData.clicked,   cls: "clicked",   pct: Math.max(Math.round(Number(deliveryRate) * 0.42), 3) },
              { key: "failed",    label: "Failed",          val: funnelData.failed,    cls: "failed",    pct: Math.max(100 - Number(deliveryRate), 2) },
            ].map(({ key, label, val, cls, pct }) => (
              <div key={key} className="funnel-stage">
                <div
                  className={`funnel-bar ${cls}`}
                  style={{ width: `${pct}%` }}
                >
                  <span>{label}</span>
                  <strong>{val.toLocaleString()}</strong>
                </div>
              </div>
            ))}
          </div>
        </article>

        {/* Snapshot */}
        <article className="list-card">
          <div className="section-title-row">
            <span className="app-badge">Snapshot</span>
            <h3>Workspace summary</h3>
          </div>

          <div className="insight-list">
            <article>
              <div className="insight-stat">
                <strong>{visibleContacts.length.toLocaleString()}</strong>
                <span className="status-chip success">Total Contacts</span>
              </div>
              <small>All-time audience records in database</small>
            </article>
            <article>
              <div className="insight-stat">
                <strong>{visibleCampaigns.length}</strong>
                <span className="status-chip active">All Campaigns</span>
              </div>
              <small>
                {visibleCampaigns.filter((c) => c.status === "sent").length}{" "}
                sent · {visibleCampaigns.filter((c) => !c.status || c.status === "draft").length} drafts
              </small>
            </article>
            <article>
              <div className="insight-stat">
                <strong>{visibleSchedules.length}</strong>
                <span className="status-chip warning">All Schedules</span>
              </div>
              <small>
                {visibleSchedules.filter((s) => s.status === "sent").length}{" "}
                sent ·{" "}
                {visibleSchedules.filter((s) => !s.status || s.status === "scheduled").length}{" "}
                upcoming
              </small>
            </article>
            <article>
              <div className="insight-stat">
                <strong>
                  {channelBreakdown.WhatsApp +
                    channelBreakdown.SMS +
                    channelBreakdown.Email +
                    channelBreakdown.All}
                </strong>
                <span className="status-chip">Campaigns & Schedules</span>
              </div>
              <small>
                WA: {channelBreakdown.WhatsApp} · SMS: {channelBreakdown.SMS} · Email:{" "}
                {channelBreakdown.Email}
              </small>
            </article>
          </div>
        </article>
      </section>
    </div>
  );
}

export default Reports;
