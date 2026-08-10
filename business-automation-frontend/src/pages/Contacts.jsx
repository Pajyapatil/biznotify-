import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faAddressBook,
  faCalendarAlt,
  faPenToSquare,
  faPlus,
  faTimes,
  faTrashCan,
  faUpload,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { useAppContext } from "../context/AppContext";
import "./AppPages.css";
import "./Contacts.css";

function Contacts() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const {
    contacts,
    contactGroups,
    saveContact,
    deleteContact,
    bulkDeleteContacts,
    createContactGroup,
    deleteContactGroup,
  } = useAppContext();

  const [form, setForm] = useState({ name: "", email: "", phone: "", group: "General" });
  const [showContactModal, setShowContactModal] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showGroupList, setShowGroupList] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [newGroupName, setNewGroupName] = useState("");
  const [selectedContacts, setSelectedContacts] = useState([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [isDeletingSelected, setIsDeletingSelected] = useState(false);

  const searchText = search.trim().toLowerCase();
  const filteredContacts = !searchText
    ? contacts
    : contacts.filter((contact) =>
        [contact.name, contact.email, contact.phone, contact.group]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(searchText))
      );

  const getContactsInGroup = (groupId) => {
    const group = contactGroups.find((entry) => entry.id === groupId);
    if (!group) {
      return [];
    }

    return contacts.filter((contact) => (group.contacts || []).includes(contact.id));
  };

  const getContactGroupNames = (contact) => {
    const namesFromMembership = (contact.groups || [])
      .map((groupId) => contactGroups.find((entry) => entry.id === groupId)?.name)
      .filter(Boolean);

    if (namesFromMembership.length) {
      return namesFromMembership;
    }

    return String(contact.group || "General")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  };

  const toggleSelect = (contactId) => {
    setSelectedContacts((current) =>
      current.includes(contactId) ? current.filter((id) => id !== contactId) : [...current, contactId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedContacts.length === filteredContacts.length && filteredContacts.length > 0) {
      setSelectedContacts([]);
      return;
    }

    setSelectedContacts(filteredContacts.map((contact) => contact.id));
  };

  const openContactModal = (contact = null) => {
    if (contact) {
      setForm({
        name: contact.name || "",
        email: contact.email || "",
        phone: contact.phone || "",
        group: contact.group || "General",
      });
      setEditingId(contact.id);
    } else {
      setForm({ name: "", email: "", phone: "", group: "General" });
      setEditingId(null);
    }

    setShowContactModal(true);
    setMessage("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const result = await saveContact(form, editingId);

    if (!result.success) {
      setMessage(result.error || "Unable to save contact");
      return;
    }

    setShowContactModal(false);
    setEditingId(null);
    setForm({ name: "", email: "", phone: "", group: "General" });
    setMessage("");
  };

  const handleDelete = async (contactId) => {
    if (!window.confirm("Delete this contact?")) {
      return;
    }

    await deleteContact(contactId);
    setSelectedContacts((current) => current.filter((id) => id !== contactId));
  };

  const handleBulkDelete = async () => {
    if (!selectedContacts.length) {
      return;
    }

    if (!window.confirm(`Delete ${selectedContacts.length} selected contact(s)?`)) {
      return;
    }

    setIsDeletingSelected(true);
    const result = await bulkDeleteContacts(selectedContacts);
    setIsDeletingSelected(false);

    if (!result.success) {
      setMessage(result.error || "Unable to delete selected contacts");
      return;
    }

    setSelectedContacts([]);
    setMessage(`${result.deletedCount || selectedContacts.length} contact(s) deleted successfully.`);
  };

  const handleImportCsv = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const text = await file.text();
    const rows = text.split(/\r?\n/).slice(1);
    let imported = 0;

    for (const row of rows) {
      const [name, email, phone, group = "Imported"] = row.split(",").map((value) => value?.trim() || "");
      if (!name || !phone) {
        continue;
      }

      const result = await saveContact({ name, email, phone, group });
      if (result.success) {
        imported += 1;
      }
    }

    setMessage(`Imported ${imported} contact(s).`);
    event.target.value = "";
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim() || !selectedContacts.length) {
      return;
    }

    const result = await createContactGroup(newGroupName, selectedContacts);
    if (!result.success) {
      setMessage(result.error || "Unable to create group");
      return;
    }

    setNewGroupName("");
    setSelectedContacts([]);
    setShowGroupModal(false);
    setMessage("Group created successfully.");
  };

  const navigateWithSelection = (path) => {
    navigate(path, {
      state: {
        selectedContacts,
        selectedGroups: contactGroups
          .filter((group) => (group.contacts || []).some((contactId) => selectedContacts.includes(contactId)))
          .map((group) => group.id),
      },
    });
  };

  return (
    <div className="app-page">
      <div className="app-hero">
        <div>
          <span className="app-badge">Audience manager</span>
          <h1>Contacts</h1>
          <p>Store contacts for running campaigns or schedules.</p>
        </div>

        <div className="header-actions">
          <button onClick={() => openContactModal()} className="button-primary">
            <FontAwesomeIcon icon={faPlus} /> Add Contact
          </button>
          <button onClick={() => setShowGroupModal(true)} className="soft-button" disabled={!selectedContacts.length}>
            <FontAwesomeIcon icon={faUsers} /> Group ({selectedContacts.length})
          </button>
          
          <button onClick={() => fileInputRef.current?.click()} className="soft-button">
            <FontAwesomeIcon icon={faUpload} /> Import CSV
          </button>
          <button onClick={() => setShowGroupList((current) => !current)} className="ghost-button">
            <FontAwesomeIcon icon={faAddressBook} /> Groups
          </button>
        </div>
      </div>

      {message && <p className="form-message success-text">{message}</p>}

      {showGroupList && (
        <div className="groups-panel">
          <div className="groups-header">
            <h3>Contact groups</h3>
            <button className="ghost-button" onClick={() => setShowGroupList(false)}>
              <FontAwesomeIcon icon={faTimes} />
            </button>
          </div>

          <div className="groups-grid">
            {contactGroups.map((group) => (
              <div key={group.id} className="group-card">
                <div className="group-info">
                  <FontAwesomeIcon icon={faUsers} />
                  <div>
                    <strong>{group.name}</strong>
                    <small>{getContactsInGroup(group.id).length} contacts</small>
                  </div>
                </div>

                {group.id !== "general" && (
                  <button
                    className="danger-button"
                    onClick={async () => {
                      const result = await deleteContactGroup(group.id);
                      setMessage(result.success ? "Group deleted successfully." : result.error);
                    }}
                  >
                    <FontAwesomeIcon icon={faTrashCan} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="table-card">
        <div className="table-toolbar">
          <input
            placeholder="Search contacts..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="app-input"
          />
          {selectedContacts.length > 0 && (
            <button className="danger-button contacts-bulk-delete" onClick={handleBulkDelete} disabled={isDeletingSelected}>
              <FontAwesomeIcon icon={faTrashCan} /> {isDeletingSelected ? "Deleting..." : "Delete all selected"}
            </button>
          )}
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={filteredContacts.length > 0 && selectedContacts.length === filteredContacts.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Group</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: "32px" }}>
                    No contacts found yet.
                  </td>
                </tr>
              ) : (
                filteredContacts.map((contact) => (
                  <tr key={contact.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedContacts.includes(contact.id)}
                        onChange={() => toggleSelect(contact.id)}
                      />
                    </td>
                    <td>{contact.name}</td>
                    <td>{contact.email || "-"}</td>
                    <td>{contact.phone}</td>
                    <td>
                      <div className="contact-group-list">
                        {getContactGroupNames(contact).map((groupName) => (
                          <span key={`${contact.id}-${groupName}`} className="group-badge">
                            {groupName}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button className="soft-button" onClick={() => openContactModal(contact)}>
                          <FontAwesomeIcon icon={faPenToSquare} />
                        </button>
                        <button className="danger-button" onClick={() => handleDelete(contact.id)}>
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
      </div>

      {showContactModal && (
        <div className="modal-overlay" onClick={() => setShowContactModal(false)}>
          <div className="modal-box" onClick={(event) => event.stopPropagation()}>
            <h3>{editingId ? "Edit contact" : "Add contact"}</h3>
            <form onSubmit={handleSubmit}>
              <input
                className="app-input"
                placeholder="Full name"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                required
              />
              <input
                className="app-input"
                placeholder="Email address"
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              />
              <input
                className="app-input"
                placeholder="Phone number"
                value={form.phone}
                onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                required
              />
              <select
                className="app-select"
                value={form.group}
                onChange={(event) => setForm((current) => ({ ...current, group: event.target.value }))}
              >
                {contactGroups.map((group) => (
                  <option key={group.id} value={group.name}>
                    {group.name}
                  </option>
                ))}
              </select>

              {message && <p className="form-message error-text">{message}</p>}

              <div className="modal-actions">
                <button type="submit" className="button-primary">
                  {editingId ? "Update" : "Save"} Contact
                </button>
                <button type="button" className="ghost-button" onClick={() => setShowContactModal(false)}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showGroupModal && (
        <div className="modal-overlay" onClick={() => setShowGroupModal(false)}>
          <div className="modal-box" onClick={(event) => event.stopPropagation()}>
            <h3>Create group</h3>
            <p>Save a reusable contact group from the selected audience.</p>
            <input
              className="app-input"
              placeholder="Group name"
              value={newGroupName}
              onChange={(event) => setNewGroupName(event.target.value)}
            />
            <div className="modal-actions">
              <button className="button-primary" onClick={handleCreateGroup}>
                Create Group
              </button>
              <button className="ghost-button" onClick={() => setShowGroupModal(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedContacts.length > 0 && (
        <div className="floating-buttons">
          <button className="button-primary schedule-btn" onClick={() => navigateWithSelection("/dashboard/schedule")}>
            <FontAwesomeIcon icon={faCalendarAlt} /> Schedule ({selectedContacts.length})
          </button>
          <button className="button-primary campaign-btn" onClick={() => navigateWithSelection("/dashboard/campaigns")}>
            <FontAwesomeIcon icon={faPlus} /> Campaign ({selectedContacts.length})
          </button>
        </div>
      )}

      <input ref={fileInputRef} type="file" hidden accept=".csv" onChange={handleImportCsv} />
    </div>
  );
}

export default Contacts;
