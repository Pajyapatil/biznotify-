import { useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendarAlt,
  faClock,
  faPaperclip,
  faPenToSquare,
  faTrashCan,
} from "@fortawesome/free-solid-svg-icons";
import EmojiInput from "../components/EmojiInput";
import MessagePhonePreview from "../components/MessagePhonePreview";
import { useAppContext } from "../context/AppContext";
import "./AppPages.css";
import "./Schedule.css";

const hours = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
const minutes = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, "0"));

const DEFAULT_FORM = {
  userId: "",
  title: "",
  message: "",
  date: "",
  hour: "09",
  minute: "00",
  meridiem: "AM",
  channel: "WhatsApp",
  targetType: "all",
  targetGroups: [],
  targetContacts: [],
  mediaLink: "",
  mediaType: "none",
};

const parseStoredTime = (value = "") => {
  const match = String(value).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) {
    return { hour: "09", minute: "00", meridiem: "AM" };
  }

  const hourValue = Number(match[1]);
  const minuteValue = match[2];
  const meridiem = (match[3] || (hourValue >= 12 ? "PM" : "AM")).toUpperCase();
  const normalizedHour = hourValue > 12 ? hourValue - 12 : hourValue === 0 ? 12 : hourValue;

  return {
    hour: String(normalizedHour).padStart(2, "0"),
    minute: minuteValue,
    meridiem,
  };
};

const buildTimeValue = ({ hour, minute, meridiem }) => `${hour}:${minute} ${meridiem}`;

const getScheduleDateTime = (date, time) => {
  if (!date || !time) {
    return new Date(0);
  }

  const parsed = parseStoredTime(time);
  let hoursValue = Number(parsed.hour);

  if (parsed.meridiem === "PM" && hoursValue !== 12) {
    hoursValue += 12;
  }

  if (parsed.meridiem === "AM" && hoursValue === 12) {
    hoursValue = 0;
  }

  return new Date(`${date}T${String(hoursValue).padStart(2, "0")}:${parsed.minute}:00`);
};

const buildInitialForm = (ownerId, state) => ({
  ...DEFAULT_FORM,
  userId: ownerId,
  targetType: state?.selectedContacts?.length ? "contacts" : DEFAULT_FORM.targetType,
  targetGroups: state?.selectedGroups || [],
  targetContacts: state?.selectedContacts || [],
});

function Schedule() {
  const location = useLocation();
  const fileInputRef = useRef(null);
  const {
    currentUser,
    users,
    contacts,
    schedules,
    contactGroups,
    saveSchedule,
    deleteSchedule,
  } = useAppContext();

  const isAdmin = currentUser?.role === "admin";
  const ownerId = isAdmin ? users[0]?.id || "" : currentUser?.id || "";

  const [form, setForm] = useState(() => buildInitialForm(ownerId, location.state));
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [activePreview, setActivePreview] = useState("WhatsApp");
  const [tableSearch, setTableSearch] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const selectedOwnerId = form.userId || ownerId;

  const visibleContacts = isAdmin
    ? contacts.filter((contact) => !selectedOwnerId || contact.userId === selectedOwnerId)
    : contacts;

  const visibleSchedules = isAdmin
    ? schedules
    : schedules.filter((schedule) => schedule.userId === currentUser?.id);

  const filteredSchedules = visibleSchedules.filter((schedule) =>
    [schedule.title, schedule.message, schedule.channel, schedule.status, schedule.date, schedule.time]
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

  const previewTitle = form.title || "Scheduled campaign";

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
    const payload = {
      ...form,
      time: buildTimeValue(form),
      audienceSize: getAudienceSize(),
    };

    const result = await saveSchedule(payload, editingId);
    if (!result.success) {
      setIsSubmitting(false);
      setMessage(result.error || "Unable to save schedule");
      return;
    }

    resetForm();
    setIsSubmitting(false);
    setMessage("Schedule saved. If the selected time is the current minute, the campaign will be created automatically.");
  };

  const handleEdit = (schedule) => {
    const parsedTime = parseStoredTime(schedule.time);
    const nextChannel = schedule.channel || "WhatsApp";
    setForm({
      userId: schedule.userId || ownerId,
      title: schedule.title || "",
      message: schedule.message || "",
      date: schedule.date || "",
      channel: nextChannel,
      targetType: schedule.targetType || "all",
      targetGroups: schedule.targetGroups || [],
      targetContacts: schedule.targetContacts || [],
      mediaLink: schedule.mediaLink || "",
      mediaType: schedule.mediaType || "none",
      ...parsedTime,
    });
    setEditingId(schedule.id);
    setMessage("");
    setActivePreview(nextChannel === "All" ? "WhatsApp" : nextChannel);
  };

  const handleDelete = async (scheduleId) => {
    if (!window.confirm("Delete this schedule?")) {
      return;
    }

    const result = await deleteSchedule(scheduleId);
    if (!result.success) {
      setMessage(result.error || "Unable to delete schedule");
    }
  };

  const handleChannelChange = (event) => {
    const nextChannel = event.target.value;
    setForm((current) => ({ ...current, channel: nextChannel }));
    if (nextChannel !== "All") {
      setActivePreview(nextChannel);
    }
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

  return (
    <div className="app-page">
      <section className="app-hero">
        <div>
          <span className="app-badge">Scheduler</span>
          <h1>Schedule campaigns</h1>
          <p>Pick a date and time to create the campaign automatically when the time arrives.</p>
        </div>
      </section>

      <section className="split-grid">
        <article className="form-card">
          <div className="section-title-row">
            <div>
              <span className="app-badge">{editingId ? "Edit schedule" : "Create schedule"}</span>
              <h3>Scheduling form</h3>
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
              placeholder="Campaign title"
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
              required
            />

            <EmojiInput
              value={form.message}
              onChange={(event) => setForm((current) => ({ ...current, message: event.target.value }))}
              placeholder="Write the scheduled message..."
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
                <span>
                  Attached {form.mediaType === "video" ? "video" : "image"} ready for the scheduled message.
                </span>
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
                value={form.channel}
                onChange={handleChannelChange}
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="SMS">SMS</option>
                <option value="Email">Email</option>
                <option value="All">All</option>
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

            <div className="audience-section">
              <label className="section-label">Target audience</label>
              <select
                className="app-select"
                value={form.targetType}
                onChange={(event) => setForm((current) => ({ ...current, targetType: event.target.value }))}
              >
                <option value="all">All contacts</option>
                <option value="groups">Selected groups</option>
                <option value="contacts">Selected contacts</option>
              </select>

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
                <strong>Audience:</strong> {getAudienceSize()} contacts
              </div>
            </div>

            <div className="form-grid two-col">
              <div className="date-input-wrapper">
                <FontAwesomeIcon icon={faCalendarAlt} className="input-icon" />
                <input
                  type="date"
                  className="app-input"
                  value={form.date}
                  onChange={(event) => setForm((current) => ({ ...current, date: event.target.value }))}
                  required
                />
              </div>

              <div className="time-input-wrapper">
                <FontAwesomeIcon icon={faClock} className="input-icon" />
                <div className="form-grid two-col">
                  <select
                    className="app-select"
                    value={form.hour}
                    onChange={(event) => setForm((current) => ({ ...current, hour: event.target.value }))}
                  >
                    {hours.map((hour) => (
                      <option key={hour} value={hour}>
                        {hour}
                      </option>
                    ))}
                  </select>
                  <select
                    className="app-select"
                    value={form.minute}
                    onChange={(event) => setForm((current) => ({ ...current, minute: event.target.value }))}
                  >
                    {minutes.map((minute) => (
                      <option key={minute} value={minute}>
                        {minute}
                      </option>
                    ))}
                  </select>
                </div>
                <select
                  className="app-select"
                  value={form.meridiem}
                  onChange={(event) => setForm((current) => ({ ...current, meridiem: event.target.value }))}
                >
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>

            {message && <p className="form-message success-text">{message}</p>}

            {isSubmitting && (
              <p className="processing-helper-copy">Processing your schedule. Please wait...</p>
            )}

            <button type="submit" className="button-primary schedule-submit" disabled={isSubmitting}>
              {isSubmitting ? (editingId ? "Updating..." : "Scheduling...") : editingId ? "Update Schedule" : "Schedule Campaign"}
            </button>
          </form>
        </article>

        <MessagePhonePreview
          title={previewTitle}
          message={form.message}
          selectedChannel={form.channel}
          audienceSize={getAudienceSize()}
          mediaLink={form.mediaLink}
          mediaType={form.mediaType}
          activePreview={activePreview}
          onPreviewChange={setActivePreview}
          extraStats={[
            { label: "Send time", value: buildTimeValue(form) },
            { label: "Send date", value: form.date || "Not set" },
          ]}
        />
      </section>

      <section className="table-card schedules-table-card">
        <div className="section-title-row">
          <div>
            <span className="app-badge">Queue</span>
            <h3>All scheduled campaigns</h3>
          </div>
        </div>

        <div className="table-toolbar">
          <input
            className="app-input"
            placeholder="Search schedules..."
            value={tableSearch}
            onChange={(event) => setTableSearch(event.target.value)}
          />
        </div>

        <div className="table-wrapper">
          <table className="app-table schedules-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Date</th>
                <th>Time</th>
                <th>Channel</th>
                <th>Status</th>
                <th>Audience</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSchedules.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "32px" }}>
                    No schedules found.
                  </td>
                </tr>
              ) : (
                filteredSchedules
                  .slice()
                  .sort((a, b) => getScheduleDateTime(b.date, b.time) - getScheduleDateTime(a.date, a.time))
                  .map((schedule) => (
                    <tr key={schedule.id}>
                      <td>
                        <strong>{schedule.title}</strong>
                        <div className="message-preview-cell">{schedule.message}</div>
                      </td>
                      <td>{schedule.date}</td>
                      <td>{schedule.time}</td>
                      <td>{schedule.channel}</td>
                      <td>{schedule.status || "scheduled"}</td>
                      <td>{schedule.audienceSize || 0}</td>
                      <td>
                        <div className="table-actions">
                          <button className="soft-button" onClick={() => handleEdit(schedule)}>
                            <FontAwesomeIcon icon={faPenToSquare} />
                          </button>
                          <button className="danger-button" onClick={() => handleDelete(schedule.id)}>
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

export default Schedule;
