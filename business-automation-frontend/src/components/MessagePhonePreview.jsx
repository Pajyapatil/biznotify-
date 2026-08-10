import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowLeft,
  faEllipsisVertical,
  faPaperclip,
  faPaperPlane,
  faPhone,
  faVideo,
} from "@fortawesome/free-solid-svg-icons";
import "./MessagePhonePreview.css";

const PREVIEW_CHANNELS = ["WhatsApp", "SMS", "Email"];

function MessagePhonePreview({
  title,
  message,
  selectedChannel,
  audienceSize,
  mediaLink,
  mediaType,
  activePreview,
  onPreviewChange,
  subtitle,
  extraStats = [],
}) {
  const previewTitle = title || "Campaign title";
  const previewMessage = message || "Your message preview will appear here once you start typing.";

  const renderPreviewMedia = (channel) => {
    if (!mediaLink) {
      return null;
    }

    if (channel === "Email") {
      return (
        <div className="message-phone-email-media-card">
          <div className="message-phone-email-media-label">
            {mediaType === "video" ? "Video attachment" : "Inline image"}
          </div>
          {mediaType === "video" ? (
            <video className="message-phone-preview-media-frame" src={mediaLink} controls muted playsInline />
          ) : (
            <img className="message-phone-preview-media-frame" src={mediaLink} alt="Message attachment preview" />
          )}
        </div>
      );
    }

    return (
      <div className="message-phone-preview-media-card">
        {mediaType === "video" ? (
          <video className="message-phone-preview-media-frame" src={mediaLink} controls muted playsInline />
        ) : (
          <img className="message-phone-preview-media-frame" src={mediaLink} alt="Message attachment preview" />
        )}
        {channel === "SMS" && <span className="message-phone-preview-media-note">Sent as MMS attachment</span>}
      </div>
    );
  };

  const renderPreviewScreen = () => {
    if (activePreview === "SMS") {
      return (
        <div className="message-phone-screen message-phone-sms-screen">
          <div className="message-phone-status-bar">
            <span>9:41</span>
            <span>Messages</span>
          </div>
          <div className="message-phone-sms-header">
            <strong>{previewTitle}</strong>
            <span className="message-phone-sms-contact">{audienceSize} contacts</span>
          </div>
          <div className="message-phone-sms-message">
            <div className="message-phone-sms-bubble message-phone-received">
              <p>Ready for your update.</p>
              <span className="message-phone-sms-time">09:39</span>
            </div>
            <div className="message-phone-sms-bubble message-phone-sent">
              {renderPreviewMedia("SMS")}
              <p className="message-phone-preview-message-text">{previewMessage}</p>
              <span className="message-phone-sms-time">09:41</span>
            </div>
          </div>
          <div className="message-phone-sms-input-area">
            <span className="message-phone-sms-placeholder">Text message</span>
            <FontAwesomeIcon icon={faPaperPlane} className="message-phone-send-icon" />
          </div>
        </div>
      );
    }

    if (activePreview === "Email") {
      return (
        <div className="message-phone-screen message-phone-email-screen">
          <div className="message-phone-status-bar">
            <span>9:41</span>
            <span>Inbox</span>
          </div>
          <div className="message-phone-email-preview-container">
            <div className="message-phone-email-subject-header">
              <h3>{previewTitle}</h3>
              <span className="message-phone-email-thread-chip">Campaign</span>
            </div>
            <div className="message-phone-email-sender-info">
              <div className="message-phone-sender-avatar">B</div>
              <div className="message-phone-sender-details">
                <span className="message-phone-sender-name">BizNotify</span>
                <span className="message-phone-sender-email">updates@biznotify.app</span>
              </div>
            </div>
            <div className="message-phone-email-recipient">To {audienceSize} contacts on mobile email</div>
            <div className="message-phone-email-body-content">
              <p>Hello,</p>
              <p className="message-phone-preview-message-text">{previewMessage}</p>
              {renderPreviewMedia("Email")}
              <p className="message-phone-email-signoff">
                Thanks,
                <br />
                BizNotify Team
              </p>
            </div>
            <div className="message-phone-email-footer-links">
              <div className="message-phone-email-actions">
                <span>Reply</span>
                <span>Forward</span>
                <span>Archive</span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="message-phone-screen message-phone-whatsapp-screen">
        <div className="message-phone-status-bar">
          <span>9:41</span>
          <span>Business chat</span>
        </div>
        <div className="message-phone-app-header">
          <button type="button" className="message-phone-back-btn" aria-label="Back">
            <FontAwesomeIcon icon={faArrowLeft} />
          </button>
          <div className="message-phone-chat-info">
            <div className="message-phone-chat-avatar">B</div>
            <div className="message-phone-chat-title">
              <h4>{previewTitle}</h4>
              <span className="message-phone-online-status">{audienceSize} recipients</span>
            </div>
          </div>
          <div className="message-phone-header-actions">
            <FontAwesomeIcon icon={faVideo} />
            <FontAwesomeIcon icon={faPhone} />
            <FontAwesomeIcon icon={faEllipsisVertical} />
          </div>
        </div>
        <div className="message-phone-chat-area">
          <div className="message-phone-system-message">BizNotify broadcast preview</div>
          <div className="message-phone-message message-phone-received">
            <div className="message-phone-message-bubble">
              <p>Hi, thanks for staying connected.</p>
              <span className="message-phone-message-time">09:40</span>
            </div>
          </div>
          <div className="message-phone-message message-phone-sent">
            <div className="message-phone-message-bubble">
              {renderPreviewMedia("WhatsApp")}
              <p className="message-phone-preview-message-text">{previewMessage}</p>
              <span className="message-phone-message-time">09:41</span>
            </div>
          </div>
        </div>
        <div className="message-phone-input-bar">
          <button type="button" className="message-phone-attach-btn" aria-label="Attach">
            <FontAwesomeIcon icon={faPaperclip} />
          </button>
          <div className="message-phone-message-input">Message</div>
          <button type="button" className="message-phone-send-btn" aria-label="Send">
            <FontAwesomeIcon icon={faPaperPlane} />
          </button>
        </div>
      </div>
    );
  };

  const stats = [
    { label: "Audience", value: audienceSize },
    { label: "Selected channel", value: selectedChannel },
    { label: "Characters", value: message.length },
    { label: "Media", value: mediaLink ? "Attached" : "None" },
    ...extraStats,
  ];

  return (
    <article className="message-preview-panel">
      <div className="section-title-row">
        <div>
          <span className="app-badge">Preview</span>
          <h3>Live message preview</h3>
        </div>
      </div>

      <div className="message-preview-mode-selector" role="tablist" aria-label="Preview channels">
        {PREVIEW_CHANNELS.map((channel) => (
          <button
            key={channel}
            type="button"
            className={`message-preview-mode-btn ${activePreview === channel ? "active" : ""}`}
            onClick={() => onPreviewChange(channel)}
          >
            {channel}
          </button>
        ))}
      </div>

      <div className="message-preview-device-frame">
        <div className="message-preview-device-notch" />
        {renderPreviewScreen()}
      </div>

      <div className="message-preview-stats-compact">
        {stats.map((item) => (
          <div key={item.label} className="message-preview-stat-mini">
            <span>{item.label}</span>
            <strong>{item.value}</strong>
          </div>
        ))}
      </div>
    </article>
  );
}

export default MessagePhonePreview;
