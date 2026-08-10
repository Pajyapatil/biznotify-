import { useState } from "react";
import "../AppPages.css";
import "./Notifications.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faCheckDouble,
  faClock,
  faEnvelope,
  faEye,
  faInbox,
  faReply,
  faSearch,
  faTrashCan,
  faTimes,
} from "@fortawesome/free-solid-svg-icons";
import { useAppContext } from "../../context/AppContext";

function Notifications() {
  const { inquiries, markInquiryRead, respondToInquiry, removeInquiry } = useAppContext();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedInquiry, setSelectedInquiry] = useState(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const text = searchTerm.trim().toLowerCase();
  const filteredInquiries = !text
    ? inquiries
    : inquiries.filter((inquiry) =>
        [inquiry.sender, inquiry.email, inquiry.subject, inquiry.message, inquiry.company]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(text))
      );

  const stats = {
    total: inquiries.length,
    unread: inquiries.filter((item) => !item.read).length,
    today: inquiries.filter(
      (item) => new Date(item.createdAt).toDateString() === new Date().toDateString()
    ).length,
  };

  const openInquiry = async (inquiry) => {
    setSelectedInquiry(inquiry);
    setReplyMessage(inquiry.adminResponse || "");
    if (!inquiry.read) {
      await markInquiryRead(inquiry.id);
    }
  };

  const handleReply = async () => {
    if (!selectedInquiry) {
      return;
    }

    const result = await respondToInquiry(selectedInquiry.id, replyMessage);
    setStatusMessage(result.success ? "Response sent successfully." : result.error);
    if (result.success) {
      setSelectedInquiry(null);
      setReplyMessage("");
    }
  };

  const handleDelete = async (inquiryId) => {
    if (!window.confirm("Delete this inquiry?")) {
      return;
    }

    const result = await removeInquiry(inquiryId);
    setStatusMessage(result.success ? "Inquiry deleted." : result.error);
    if (selectedInquiry?.id === inquiryId) {
      setSelectedInquiry(null);
    }
  };

  return (
    <div className="app-page notifications-page">
      <section className="app-hero">
        <div>
          <span className="app-badge">Notifications</span>
          <h1>Message center</h1>
          <p>Contact-form messages from the landing page.</p>
        </div>
      </section>

      {statusMessage && <p className="form-message success-text">{statusMessage}</p>}

      <div className="notifications-stats-grid">
        <div className="stat-card">
          <div className="stat-icon total">
            <FontAwesomeIcon icon={faEnvelope} />
          </div>
          <div className="stat-content">
            <span>Total Messages</span>
            <strong>{stats.total}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon unread">
            <FontAwesomeIcon icon={faBell} />
          </div>
          <div className="stat-content">
            <span>Unread</span>
            <strong>{stats.unread}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon today">
            <FontAwesomeIcon icon={faClock} />
          </div>
          <div className="stat-content">
            <span>Today</span>
            <strong>{stats.today}</strong>
          </div>
        </div>
      </div>

      <div className="notifications-toolbar">
        <div className="search-wrapper">
          <FontAwesomeIcon icon={faSearch} className="search-icon" />
          <input
            className="search-input"
            placeholder="Search messages..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </div>
      </div>

      <div className="notifications-list">
        {filteredInquiries.length === 0 ? (
          <div className="empty-state">
            <FontAwesomeIcon icon={faInbox} className="empty-icon" />
            <h3>No messages yet</h3>
            <p>Landing page contact messages will appear here.</p>
          </div>
        ) : (
          filteredInquiries.map((inquiry) => (
            <div
              key={inquiry.id}
              className={`notification-item ${inquiry.read ? "" : "unread"}`}
              onClick={() => openInquiry(inquiry)}
            >
              <div className="notification-icon">
                <FontAwesomeIcon icon={inquiry.read ? faEye : faBell} />
              </div>
              <div className="notification-content">
                <div className="notification-header">
                  <h4>{inquiry.sender || `${inquiry.firstName} ${inquiry.lastName}`}</h4>
                  <span className="category-badge">{inquiry.category || inquiry.inquiryType || "general"}</span>
                </div>
                <p className="notification-message">
                  <strong>{inquiry.subject || "Contact inquiry"}</strong>
                  {inquiry.message ? ` - ${inquiry.message}` : ""}
                </p>
                <div className="notification-meta">
                  <span>
                    <FontAwesomeIcon icon={faEnvelope} />
                    {inquiry.email}
                  </span>
                  <span>
                    <FontAwesomeIcon icon={faClock} />
                    {new Date(inquiry.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="notification-actions" onClick={(event) => event.stopPropagation()}>
                <button onClick={() => openInquiry(inquiry)} title="View Details">
                  <FontAwesomeIcon icon={faEye} />
                </button>
                <button onClick={() => handleDelete(inquiry.id)} title="Delete">
                  <FontAwesomeIcon icon={faTrashCan} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {selectedInquiry && (
        <div className="modal-overlay" onClick={() => setSelectedInquiry(null)}>
          <div className="modal-box notification-detail-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <h3>Message Details</h3>
              <button className="close-btn" onClick={() => setSelectedInquiry(null)}>
                <FontAwesomeIcon icon={faTimes} />
              </button>
            </div>

            <div className="detail-section">
              <h4>Contact Information</h4>
              <div className="detail-grid">
                <div className="detail-item">
                  <span className="label">Sender</span>
                  <span className="value">{selectedInquiry.sender}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Email</span>
                  <span className="value">{selectedInquiry.email}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Phone</span>
                  <span className="value">{selectedInquiry.phone || "Not provided"}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Company</span>
                  <span className="value">{selectedInquiry.company || "Not provided"}</span>
                </div>
              </div>
            </div>

            <div className="detail-section">
              <h4>Message</h4>
              <div className="message-content">{selectedInquiry.message}</div>
            </div>

            <div className="detail-section">
              <h4>Reply</h4>
              <textarea
                className="app-textarea"
                rows={5}
                value={replyMessage}
                onChange={(event) => setReplyMessage(event.target.value)}
                placeholder="Write the response that should be emailed back to the customer..."
              />
            </div>

            <div className="detail-actions">
              <button className="button-primary" onClick={handleReply}>
                <FontAwesomeIcon icon={faReply} /> Send Response
              </button>
              <button className="ghost-button" onClick={() => setSelectedInquiry(null)}>
                <FontAwesomeIcon icon={faCheckDouble} /> Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default Notifications;