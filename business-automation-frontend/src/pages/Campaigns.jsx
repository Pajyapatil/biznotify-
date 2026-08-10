import { useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faEnvelope,
  faPaperclip,
  faPaperPlane,
  faPenToSquare,
  faTrashCan,
} from "@fortawesome/free-solid-svg-icons";
import EmojiInput from "../components/EmojiInput";
import MessagePhonePreview from "../components/MessagePhonePreview";
import { useAppContext } from "../context/AppContext";
import "./AppPages.css";
import "./Campaigns.css";

const DEFAULT_FORM = {
  userId: "",
  name: "",
  message: "",
  channel: "WhatsApp",
  targetType: "all",
  targetGroups: [],
  targetContacts: [],
  mediaLink: "",
  mediaType: "none",
  sendNow: false,
};

const buildInitialForm = (ownerId, state) => ({
  ...DEFAULT_FORM,
  userId: ownerId,
  targetType: state?.selectedContacts?.length ? "contacts" : DEFAULT_FORM.targetType,
  targetGroups: state?.selectedGroups || [],
  targetContacts: state?.selectedContacts || [],
});

function Campaigns() {
  const location = useLocation();
  const fileInputRef = useRef(null);
  const {
    currentUser,
    users,
    contacts,
    campaigns,
    contactGroups,
    saveCampaign,
    sendCampaignNow,
    deleteCampaign,
  } = useAppContext();

  const isAdmin = currentUser?.role === "admin";
  const ownerId = isAdmin ? users[0]?.id || "" : currentUser?.id || "";

  const [form, setForm] = useState(() => buildInitialForm(ownerId, location.state));
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [activePreview, setActivePreview] = useState("WhatsApp");
  const [tableSearch, setTableSearch] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sendingCampaignId, setSendingCampaignId] = useState("");
  const selectedOwnerId = form.userId || ownerId;

  const visibleContacts = isAdmin
    ? contacts.filter((contact) => !selectedOwnerId || contact.userId === selectedOwnerId)
    : contacts;

  const visibleCampaigns = isAdmin
    ? campaigns
    : campaigns.filter((campaign) => campaign.userId === currentUser?.id);

  const filteredCampaigns = visibleCampaigns.filter((campaign) =>
    [campaign.name, campaign.message, campaign.channel, campaign.status]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(tableSearch.trim().toLowerCase()))
  );

  const getSelectedGroupAudienceCount = () =>
    new Set(
      contactGroups
        .filter((group) => form.targetGroups.includes(group.id))
        .flatMap((group) => group.contacts || [])
    ).size;

  const getAudienceSize = () => {
    switch (form.targetType) {
      case "contacts":
        return new Set(form.targetContacts).size;
      case "groups":
        return getSelectedGroupAudienceCount();
      case "allGroups":
      case "all":
      case "allContacts":
      default:
        return visibleContacts.length;
    }
  };

  const audienceSize = getAudienceSize();
  const previewTitle = form.name || "Campaign title";

  const resetForm = () => {
    setForm(buildInitialForm(ownerId, location.state));
    setEditingId(null);
    setMessage("");
    setActivePreview("WhatsApp");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setMessage("");

    const result = await saveCampaign(
      {
        ...form,
        audienceSize,
      },
      editingId
    );

    if (!result.success) {
      setIsSubmitting(false);
      setMessage(result.error || "Unable to save campaign");
      return;
    }

    resetForm();
    setIsSubmitting(false);
    setMessage(form.sendNow ? "Campaign saved and sent." : "Campaign saved successfully.");
  };

  const handleEdit = (campaign) => {
    const nextChannel = campaign.channel || "WhatsApp";
    setForm({
      userId: campaign.userId || ownerId,
      name: campaign.name || "",
      message: campaign.message || "",
      channel: nextChannel,
      targetType: campaign.targetType || "all",
      targetGroups: campaign.targetGroups || [],
      targetContacts: campaign.targetContacts || [],
      mediaLink: campaign.mediaLink || "",
      mediaType: campaign.mediaType || "none",
      sendNow: false,
    });
    setActivePreview(nextChannel === "All" ? "WhatsApp" : nextChannel);
    setEditingId(campaign.id);
    setMessage("");
  };

  const handleDelete = async (campaignId) => {
    if (!window.confirm("Delete this campaign?")) {
      return;
    }

    const result = await deleteCampaign(campaignId);
    if (!result.success) {
      setMessage(result.error || "Unable to delete campaign");
    }
  };

  const handleSendNow = async (campaignId) => {
    setSendingCampaignId(campaignId);
    const result = await sendCampaignNow(campaignId);
    setSendingCampaignId("");
    setMessage(result.success ? "Campaign sent successfully." : result.error);
  };

  const handleFileAttach = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setForm((current) => ({
        ...current,
        mediaLink: reader.result,
        mediaType: file.type.startsWith("video/") ? "video" : "image",
      }));
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  const toggleGroup = (groupId) => {
    setForm((current) => ({
      ...current,
      targetGroups: current.targetGroups.includes(groupId)
        ? current.targetGroups.filter((id) => id !== groupId)
        : [...current.targetGroups, groupId],
    }));
  };

  const toggleContact = (contactId) => {
    setForm((current) => ({
      ...current,
      targetContacts: current.targetContacts.includes(contactId)
        ? current.targetContacts.filter((id) => id !== contactId)
        : [...current.targetContacts, contactId],
    }));
  };

  const handleChannelChange = (event) => {
    const nextChannel = event.target.value;
    setForm((current) => ({ ...current, channel: nextChannel }));
    if (nextChannel !== "All") {
      setActivePreview(nextChannel);
    }
  };

  return (
    <div className="app-page">
      <section className="app-hero">
        <div>
          <span className="app-badge">Campaign studio</span>
          <h1>Campaigns</h1>
          <p>Create campaigns and optionally send them right away.</p>
        </div>
      </section>

      <section className="split-grid">
        <article className="form-card">
          <div className="section-title-row">
            <div>
              <span className="app-badge">{editingId ? "Edit campaign" : "Create campaign"}</span>
              <h3>Campaign composer</h3>
            </div>
            {editingId && (
              <button type="button" className="ghost-button" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>

          <form className="form-grid" onSubmit={handleSubmit}>
            {isAdmin && (
              <select
                className="app-select"
                value={selectedOwnerId}
                onChange={(event) => setForm((current) => ({ ...current, userId: event.target.value }))}
                required
              >
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} ({user.role})
                  </option>
                ))}
              </select>
            )}

            <input
              className="app-input"
              placeholder="Campaign name"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              required
            />

            <select
              className="app-select"
              value={form.channel}
              onChange={handleChannelChange}
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="SMS">SMS</option>
              <option value="Email">Email</option>
              <option value="All">All</option>
            </select>

            <EmojiInput
              value={form.message}
              onChange={(event) => setForm((current) => ({ ...current, message: event.target.value }))}
              placeholder="Write the message for this campaign..."
              rows={5}
              toolbarActions={
                <button
                  type="button"
                  className="emoji-toolbar-btn"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach file"
                >
                  <FontAwesomeIcon icon={faPaperclip} />
                </button>
              }
            />

            {form.mediaLink && (
              <div className="composer-media-status">
                <span>Attached {form.mediaType === "video" ? "video" : "image"} ready for delivery.</span>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => setForm((current) => ({ ...current, mediaLink: "", mediaType: "none" }))}
                >
                  Remove media
                </button>
              </div>
            )}

            <div className="form-grid two-col">
              <select
                className="app-select"
                value={form.targetType}
                onChange={(event) => setForm((current) => ({ ...current, targetType: event.target.value }))}
              >
                <option value="all">All contacts</option>
                <option value="groups">Selected groups</option>
                <option value="contacts">Selected contacts</option>
              </select>

              <input
                className="app-input"
                placeholder="Media URL (optional)"
                value={form.mediaLink}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    mediaLink: event.target.value,
                    mediaType: event.target.value ? "image" : "none",
                  }))
                }
              />
            </div>

            {form.targetType === "groups" && (
              <div className="groups-selector">
                {contactGroups
                  .filter((group) => group.id !== "general")
                  .map((group) => (
                    <label key={group.id} className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={form.targetGroups.includes(group.id)}
                        onChange={() => toggleGroup(group.id)}
                      />
                      <span>{group.name}</span>
                      <small>{(group.contacts || []).length} contacts</small>
                    </label>
                  ))}
              </div>
            )}

            {form.targetType === "contacts" && (
              <div className="groups-selector">
                {visibleContacts.map((contact) => (
                  <label key={contact.id} className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={form.targetContacts.includes(contact.id)}
                      onChange={() => toggleContact(contact.id)}
                    />
                    <span>{contact.name}</span>
                    <small>{contact.email || contact.phone}</small>
                  </label>
                ))}
              </div>
            )}

            <div className="audience-summary">
              <strong>Audience:</strong> {audienceSize} contacts
            </div>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={form.sendNow}
                onChange={(event) => setForm((current) => ({ ...current, sendNow: event.target.checked }))}
              />
              <span>Send now after saving</span>
            </label>

            {message && <p className="form-message success-text">{message}</p>}

            {isSubmitting && (
              <p className="processing-helper-copy">Processing your campaign. Please wait...</p>
            )}

            <button type="submit" className="button-primary campaigns-submit" disabled={isSubmitting}>
              <FontAwesomeIcon icon={form.sendNow ? faPaperPlane : faEnvelope} />{" "}
              {isSubmitting
                ? editingId
                  ? "Updating..."
                  : form.sendNow
                    ? "Saving and Sending..."
                    : "Saving..."
                : editingId
                  ? "Update Campaign"
                  : form.sendNow
                    ? "Save and Send"
                    : "Save Campaign"}
            </button>
          </form>
        </article>

        <MessagePhonePreview
          title={previewTitle}
          message={form.message}
          selectedChannel={form.channel}
          audienceSize={audienceSize}
          mediaLink={form.mediaLink}
          mediaType={form.mediaType}
          activePreview={activePreview}
          onPreviewChange={setActivePreview}
          subtitle="See how this campaign reads on mobile across channels before you send it."
        />
      </section>

      <section className="table-card campaigns-table-card">
        <div className="section-title-row">
          <div>
            <span className="app-badge">Saved campaigns</span>
            <h3>Campaign library</h3>
          </div>
        </div>

        <div className="table-toolbar">
          <input
            className="app-input"
            placeholder="Search campaigns..."
            value={tableSearch}
            onChange={(event) => setTableSearch(event.target.value)}
          />
        </div>

        <div className="table-wrapper">
          <table className="app-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Channel</th>
                <th>Status</th>
                <th>Audience</th>
                <th>Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: "32px" }}>
                    No campaigns found.
                  </td>
                </tr>
              ) : (
                filteredCampaigns.map((campaign) => (
                  <tr key={campaign.id}>
                    <td>
                      <strong>{campaign.name}</strong>
                      <div className="message-preview-cell">{campaign.message}</div>
                    </td>
                    <td>
                      <span className="channel-chip">{campaign.channel}</span>
                    </td>
                    <td>{campaign.status || "draft"}</td>
                    <td>{campaign.audienceSize || 0}</td>
                    <td>{new Date(campaign.updatedAt || campaign.createdAt).toLocaleString()}</td>
                    <td>
                      <div className="table-actions">
                        {campaign.status !== "sent" && (
                          <button
                            className="button-primary"
                            onClick={() => handleSendNow(campaign.id)}
                            disabled={sendingCampaignId === campaign.id}
                          >
                            <FontAwesomeIcon icon={faPaperPlane} />
                          </button>
                        )}
                        <button className="soft-button" onClick={() => handleEdit(campaign)}>
                          <FontAwesomeIcon icon={faPenToSquare} />
                        </button>
                        <button className="danger-button" onClick={() => handleDelete(campaign.id)}>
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
      </section>

      <input ref={fileInputRef} type="file" hidden accept="image/*,video/*" onChange={handleFileAttach} />
    </div>
  );
}

export default Campaigns;
