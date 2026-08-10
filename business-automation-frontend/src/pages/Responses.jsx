import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faClock,
  faComments,
  faEnvelope,
  faEye,
  faInbox,
  faPaperPlane,
  faReply,
  faSearch,
  faTrashCan,
  faTriangleExclamation,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import "./AppPages.css";
import "./Admin/Notifications.css";
import "./Responses.css";
import { useAppContext } from "../context/AppContext";

const FALLBACK_MODES = new Set(["fallback", "mock"]);

const formatDateTime = (value) => {
  if (!value) {
    return "Not available";
  }

  return new Date(value).toLocaleString();
};

const getLatestMessage = (messages = [], direction = "") =>
  messages
    .slice()
    .reverse()
    .find((message) => !direction || message.direction === direction);

const mapCampaignReply = (entry) => {
  const messages = Array.isArray(entry.messages) ? entry.messages : [];
  const latestContactMessage = getLatestMessage(messages, "contact");
  const responseHistory = messages
    .filter((message) => message.direction === "user")
    .map((message) => ({
      message: message.content,
      respondedBy: message.sentBy,
      respondedById: message.sentById,
      respondedAt: message.sentAt,
    }));

  return {
    ...entry,
    sourceKind: "campaignReply",
    sender: entry.contactName || "Customer reply",
    email: entry.contactEmail || "",
    phone: entry.contactPhone || "",
    message: latestContactMessage?.content || entry.preview || "No message content.",
    adminResponse: responseHistory[responseHistory.length - 1]?.message || "",
    responseHistory,
    channel: entry.channel || "Email",
    status: entry.status || "new",
    createdAt: entry.updatedAt || entry.createdAt,
  };
};

function Responses() {
  const {
    emailLog,
    inquiries,
    campaignReplies,
    respondToInquiry,
    respondToCampaignReply,
    removeInquiry,
    removeCampaignReply,
    removeEmailLog,
  } = useAppContext();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [processingId, setProcessingId] = useState("");

  const fallbackEntries = useMemo(
    () => emailLog.filter((entry) => FALLBACK_MODES.has(String(entry.mode || "").toLowerCase())),
    [emailLog]
  );

  const replyEntries = useMemo(
    () => [
      ...inquiries.map((entry) => ({ ...entry, sourceKind: "inquiry" })),
      ...campaignReplies.map(mapCampaignReply),
    ],
    [campaignReplies, inquiries]
  );

  const stats = {
    total: fallbackEntries.length + replyEntries.length,
    fallbacks: fallbackEntries.length,
    replies: replyEntries.length,
    pending: replyEntries.filter((entry) => !["responded", "closed"].includes(entry.status)).length,
  };

  const records = useMemo(() => {
    const fallbackRecords = fallbackEntries.map((entry) => ({
      id: `fallback-${entry.id}`,
      type: "fallback",
      createdAt: entry.createdAt,
      searchValue: [entry.subject, entry.text, entry.mode, entry.source, ...(entry.to || [])]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
      data: entry,
    }));

      const replyRecords = replyEntries.map((entry) => ({
        id: `reply-${entry.id}`,
        type: "reply",
        sourceKind: entry.sourceKind,
        createdAt: entry.createdAt,
        searchValue: [
        entry.sender,
        entry.email,
          entry.phone,
          entry.subject,
          entry.message,
          entry.channel,
          entry.campaignName,
          entry.recipientEmail,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        data: entry,
    }));

    return [...replyRecords, ...fallbackRecords].sort(
      (left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0)
    );
  }, [fallbackEntries, replyEntries]);

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredRecords = records.filter((record) => {
    if (filterType !== "all" && record.type !== filterType) {
      return false;
    }

    if (!normalizedSearch) {
      return true;
    }

    return record.searchValue.includes(normalizedSearch);
  });

  const openRecord = (record) => {
    setSelectedRecord(record);
    if (record.type === "reply") {
      setReplyMessage(record.data.adminResponse || "");
    } else {
      setReplyMessage("");
    }
  };

  const closeRecord = () => {
    setSelectedRecord(null);
    setReplyMessage("");
  };

  const handleReply = async () => {
    if (!selectedRecord || selectedRecord.type !== "reply") {
      return;
    }

    const message = replyMessage.trim();
    if (!message) {
      setStatusMessage("Reply message is required before sending.");
      return;
    }

    setProcessingId(selectedRecord.id);
    const result =
      selectedRecord.sourceKind === "campaignReply"
        ? await respondToCampaignReply(selectedRecord.data.id, message)
        : await respondToInquiry(selectedRecord.data.id, message);
    setStatusMessage(result.success ? "Response saved successfully." : result.error);
    setProcessingId("");

    if (result.success) {
      closeRecord();
    }
  };

  const handleDelete = async (record) => {
    const prompt =
      record.type === "fallback"
        ? "Delete this fallback record?"
        : "Delete this customer response record?";

    if (!window.confirm(prompt)) {
      return;
    }

    setProcessingId(record.id);
    const result = record.type === "fallback"
      ? await removeEmailLog(record.data.id)
      : record.sourceKind === "campaignReply"
        ? await removeCampaignReply(record.data.id)
        : await removeInquiry(record.data.id);

    setProcessingId("");
    setStatusMessage(
      result.success
        ? record.type === "fallback"
          ? "Fallback record deleted."
          : "Response deleted."
        : result.error
    );

    if (selectedRecord?.id === record.id && result.success) {
      closeRecord();
    }
  };

  return (
    <div className="app-page responses-page notifications-page">
      <section className="app-hero">
        <div>
          <span className="app-badge">Responses</span>
          <h1>User response center</h1>
          <p>Review fallback delivery activity and customer replies from your contact campaigns.</p>
        </div>
      </section>

      {statusMessage && <p className="form-message success-text">{statusMessage}</p>}

      <div className="notifications-stats-grid responses-stats-grid">
        <div className="stat-card">
          <div className="stat-icon total">
            <FontAwesomeIcon icon={faBell} />
          </div>
          <div className="stat-content">
            <span>Total activity</span>
            <strong>{stats.total}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon warning responses-warning-icon">
            <FontAwesomeIcon icon={faTriangleExclamation} />
          </div>
          <div className="stat-content">
            <span>Fallbacks</span>
            <strong>{stats.fallbacks}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon today">
            <FontAwesomeIcon icon={faComments} />
          </div>
          <div className="stat-content">
            <span>Replies</span>
            <strong>{stats.replies}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon unread">
            <FontAwesomeIcon icon={faClock} />
          </div>
          <div className="stat-content">
            <span>Pending</span>
            <strong>{stats.pending}</strong>
          </div>
        </div>
      </div>

      <div className="notifications-toolbar responses-toolbar">
        <div className="search-wrapper">
          <FontAwesomeIcon icon={faSearch} className="search-icon" />
          <input
            className="search-input"
            placeholder="Search fallback messages and replies..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>

        <div className="filter-group responses-filter-group">
          <label htmlFor="response-filter">Filter</label>
          <select
            id="response-filter"
            className="filter-select"
            value={filterType}
            onChange={(event) => setFilterType(event.target.value)}
          >
            <option value="all">All activity</option>
            <option value="reply">Replies only</option>
            <option value="fallback">Fallbacks only</option>
          </select>
        </div>
      </div>

      <div className="notifications-list responses-list">
        {filteredRecords.length === 0 ? (
          <div className="empty-state responses-empty-state">
            <FontAwesomeIcon icon={faInbox} className="empty-icon" />
            <h3>No response activity yet</h3>
            <p>Customer replies and fallback delivery logs will appear here.</p>
          </div>
        ) : (
          filteredRecords.map((record) => {
            const item = record.data;
            const lastReply = item.responseHistory?.[item.responseHistory.length - 1];
            const isProcessing = processingId === record.id;

            return (
              <div
                key={record.id}
                className={`notification-item ${record.type === "reply" && item.status !== "responded" ? "unread" : ""}`}
                onClick={() => openRecord(record)}
              >
                <div className={`notification-icon ${record.type === "reply" ? "contact" : "fallback"}`}>
                  <FontAwesomeIcon icon={record.type === "reply" ? faComments : faTriangleExclamation} />
                </div>

                <div className="notification-content">
                  <div className="notification-header">
                    <h4>{record.type === "reply" ? item.sender || "Customer reply" : item.subject || "Fallback delivery"}</h4>
                    <span className={`category-badge ${record.type}`}>
                      {record.type === "reply" ? item.channel || "Reply" : item.mode || "fallback"}
                    </span>
                    {record.type === "reply" && (
                      <span className={`priority-badge ${item.status === "responded" ? "normal" : "high"}`}>
                        {item.status || "new"}
                      </span>
                    )}
                  </div>

                  <p className="notification-message">
                    {record.type === "reply"
                      ? item.message
                      : item.text || "No fallback preview available."}
                  </p>

                  <div className="notification-meta">
                    <span>
                      <FontAwesomeIcon icon={faEnvelope} />
                      {record.type === "reply"
                        ? item.email || item.phone || "No customer detail"
                        : (item.to || []).join(", ") || "Unknown recipient"}
                    </span>
                    {record.type === "reply" && item.campaignName && (
                      <span>
                        <FontAwesomeIcon icon={faPaperPlane} />
                        {item.campaignName}
                      </span>
                    )}
                    <span>
                      <FontAwesomeIcon icon={faClock} />
                      {formatDateTime(item.createdAt)}
                    </span>
                    {record.type === "reply" && lastReply && (
                      <span className="responses-last-reply-inline">
                        <FontAwesomeIcon icon={faReply} />
                        Last reply sent {formatDateTime(lastReply.respondedAt)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="notification-actions" onClick={(event) => event.stopPropagation()}>
                  <button onClick={() => openRecord(record)} title="View details" disabled={isProcessing}>
                    <FontAwesomeIcon icon={faEye} />
                  </button>
                  <button onClick={() => handleDelete(record)} title="Delete" disabled={isProcessing}>
                    <FontAwesomeIcon icon={faTrashCan} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {selectedRecord && (
        <div className="modal-overlay" onClick={closeRecord}>
          <div className="modal-box notification-detail-modal responses-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>{selectedRecord.type === "reply" ? "Customer reply details" : "Fallback delivery details"}</h3>
              <button className="close-btn" onClick={closeRecord}>
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>

            {selectedRecord.type === "reply" ? (
              <>
                <div className="detail-section">
                  <h4>Contact information</h4>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="label">Sender</span>
                      <span className="value">{selectedRecord.data.sender || "Customer"}</span>
                    </div>
                    <div className="detail-item">
                      <span className="label">Channel</span>
                      <span className="value">{selectedRecord.data.channel || "Email"}</span>
                    </div>
                    <div className="detail-item">
                      <span className="label">Email</span>
                      <span className="value">{selectedRecord.data.email || "Not provided"}</span>
                    </div>
                    <div className="detail-item">
                      <span className="label">Phone</span>
                      <span className="value">{selectedRecord.data.phone || "Not provided"}</span>
                    </div>
                    <div className="detail-item">
                      <span className="label">Campaign</span>
                      <span className="value">{selectedRecord.data.campaignName || "Direct reply"}</span>
                    </div>
                    <div className="detail-item">
                      <span className="label">Reply inbox</span>
                      <span className="value">{selectedRecord.data.recipientEmail || "Not available"}</span>
                    </div>
                  </div>
                </div>

                <div className="detail-section">
                  <h4>Customer message</h4>
                  <div className="message-content">{selectedRecord.data.message || "No message content."}</div>
                </div>

                {!!selectedRecord.data.responseHistory?.length && (
                  <div className="detail-section">
                    <h4>Reply history</h4>
                    <div className="responses-history-list">
                      {selectedRecord.data.responseHistory.map((entry) => (
                        <div key={`${entry.respondedAt}-${entry.message}`} className="responses-history-card">
                          <strong>{entry.respondedBy || "Team"}</strong>
                          <p>{entry.message}</p>
                          <small>{formatDateTime(entry.respondedAt)}</small>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="detail-section">
                  <h4>Send reply</h4>
                  <textarea
                    className="app-textarea"
                    rows={5}
                    value={replyMessage}
                    onChange={(event) => setReplyMessage(event.target.value)}
                    placeholder="Write the response that should be sent back to this contact..."
                  />
                </div>

                <div className="detail-actions">
                  <button
                    className="button-primary"
                    onClick={handleReply}
                    disabled={processingId === selectedRecord.id}
                  >
                    <FontAwesomeIcon icon={faPaperPlane} />{" "}
                    {processingId === selectedRecord.id ? "Sending..." : "Send reply"}
                  </button>
                  <button
                    className="danger-button"
                    onClick={() => handleDelete(selectedRecord)}
                    disabled={processingId === selectedRecord.id}
                  >
                    <FontAwesomeIcon icon={faTrashCan} /> Delete
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="detail-section">
                  <h4>Fallback summary</h4>
                  <div className="detail-grid">
                    <div className="detail-item">
                      <span className="label">Mode</span>
                      <span className="value">{selectedRecord.data.mode || "fallback"}</span>
                    </div>
                    <div className="detail-item">
                      <span className="label">Source</span>
                      <span className="value">{selectedRecord.data.source || "System"}</span>
                    </div>
                    <div className="detail-item">
                      <span className="label">Recipients</span>
                      <span className="value">
                        {(selectedRecord.data.to || []).join(", ") || "Unknown recipient"}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="label">Created</span>
                      <span className="value">{formatDateTime(selectedRecord.data.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="detail-section">
                  <h4>Fallback content</h4>
                  <div className="message-content">{selectedRecord.data.text || "No fallback preview available."}</div>
                </div>

                {selectedRecord.data.error && (
                  <div className="detail-section">
                    <h4>Error details</h4>
                    <div className="message-content">
                      {typeof selectedRecord.data.error === "string"
                        ? selectedRecord.data.error
                        : JSON.stringify(selectedRecord.data.error, null, 2)}
                    </div>
                  </div>
                )}

                <div className="detail-actions">
                  <button
                    className="danger-button"
                    onClick={() => handleDelete(selectedRecord)}
                    disabled={processingId === selectedRecord.id}
                  >
                    <FontAwesomeIcon icon={faTrashCan} /> Delete
                  </button>
                  <button className="ghost-button" onClick={closeRecord}>
                    Close
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default Responses;
