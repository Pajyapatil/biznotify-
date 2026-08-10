import Contact from "../models/Contact.js";
import ContactGroup from "../models/ContactGroup.js";
import { canManageUserResources, normalizeId, normalizeIdArray, toObjectId } from "../utils/dbHelpers.js";
import { syncContactGroupMemberships } from "../utils/contactGroupSync.js";
import { serializeContact, serializeContacts } from "../utils/serializers.js";

const normalizeGroup = (value) => value?.trim() || "General";

const getScopedOwnerId = (requestUser, requestedUserId) =>
  requestUser.role === "admin" && requestedUserId ? requestedUserId : requestUser.id;

export const getContacts = async (req, res) => {
  try {
    const ownerId = getScopedOwnerId(req.user, req.query.userId);
    const query = req.user.role === "admin" && !req.query.userId ? {} : { userId: toObjectId(ownerId) };
    const contacts = await Contact.find(query).sort({ createdAt: -1 }).lean();

    return res.json({
      success: true,
      contacts: serializeContacts(contacts),
      count: contacts.length,
    });
  } catch (error) {
    console.error("Get contacts error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error fetching contacts",
      contacts: [],
    });
  }
};

export const getContactsByUser = async (req, res) => {
  if (!canManageUserResources(req.user, req.params.userId)) {
    return res.status(403).json({
      success: false,
      message: "Not authorized to view these contacts",
    });
  }

  req.query.userId = req.params.userId;
  return getContacts(req, res);
};

export const getContactById = async (req, res) => {
  try {
    const contact = await Contact.findById(req.params.id).lean();

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Contact not found",
      });
    }

    if (!canManageUserResources(req.user, contact.userId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to view this contact",
      });
    }

    return res.json({
      success: true,
      contact: serializeContact(contact),
    });
  } catch (error) {
    console.error("Get contact error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error fetching contact",
    });
  }
};

export const createContact = async (req, res) => {
  try {
    const { name, email = "", phone, company = "", notes = "", tags = [], userId } = req.body;
    const ownerId = getScopedOwnerId(req.user, userId);

    if (!name || !phone) {
      return res.status(400).json({
        success: false,
        message: "Name and phone are required",
      });
    }

    if (!canManageUserResources(req.user, ownerId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to create contacts for this user",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone.trim();

    const duplicateQuery = {
      userId: toObjectId(ownerId),
      $or: [{ phone: normalizedPhone }],
    };

    if (normalizedEmail) {
      duplicateQuery.$or.push({ email: normalizedEmail });
    }

    const duplicate = await Contact.findOne(duplicateQuery).lean();
    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: "Contact with this email or phone already exists",
      });
    }

    const requestedGroupName = normalizeGroup(req.body.group);

    const contact = await Contact.create({
      userId: ownerId,
      name: name.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      group: requestedGroupName,
      company: company.trim(),
      notes: notes.trim(),
      tags: Array.isArray(tags) ? tags : [],
    });

    if (requestedGroupName !== "General") {
      await ContactGroup.findOneAndUpdate(
        { userId: toObjectId(ownerId), name: requestedGroupName },
        { $addToSet: { contacts: contact._id } }
      );
    }

    await syncContactGroupMemberships(ownerId, [contact.id]);

    return res.status(201).json({
      success: true,
      contact: serializeContact(contact),
      data: serializeContact(contact),
      message: "Contact created successfully",
    });
  } catch (error) {
    console.error("Create contact error:", error);
    return res.status(400).json({
      success: false,
      message: error.message || "Server error creating contact",
    });
  }
};

export const updateContact = async (req, res) => {
  try {
    const contact = await Contact.findById(req.params.id);
    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Contact not found",
      });
    }

    if (!canManageUserResources(req.user, contact.userId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to update this contact",
      });
    }

    const nextEmail = req.body.email !== undefined ? req.body.email.trim().toLowerCase() : contact.email;
    const nextPhone = req.body.phone !== undefined ? req.body.phone.trim() : contact.phone;

    const duplicateQuery = {
      _id: { $ne: contact._id },
      userId: contact.userId,
      $or: [{ phone: nextPhone }],
    };

    if (nextEmail) {
      duplicateQuery.$or.push({ email: nextEmail });
    }

    const duplicate = await Contact.findOne(duplicateQuery).lean();
    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: "Another contact already uses this email or phone",
      });
    }

    contact.name = req.body.name !== undefined ? req.body.name.trim() : contact.name;
    contact.email = nextEmail;
    contact.phone = nextPhone;
    contact.group = req.body.group !== undefined ? normalizeGroup(req.body.group) : contact.group;
    contact.company = req.body.company !== undefined ? req.body.company.trim() : contact.company;
    contact.notes = req.body.notes !== undefined ? req.body.notes.trim() : contact.notes;
    contact.tags = Array.isArray(req.body.tags) ? req.body.tags : contact.tags;
    await contact.save();

    const requestedGroupName = req.body.group !== undefined ? normalizeGroup(req.body.group) : "";
    if (requestedGroupName && requestedGroupName !== "General") {
      await ContactGroup.findOneAndUpdate(
        { userId: contact.userId, name: requestedGroupName },
        { $addToSet: { contacts: contact._id } }
      );
    }

    await syncContactGroupMemberships(contact.userId, [contact.id]);

    return res.json({
      success: true,
      contact: serializeContact(contact),
      data: serializeContact(contact),
      message: "Contact updated successfully",
    });
  } catch (error) {
    console.error("Update contact error:", error);
    return res.status(400).json({
      success: false,
      message: error.message || "Server error updating contact",
    });
  }
};

export const deleteContact = async (req, res) => {
  try {
    const contact = await Contact.findById(req.params.id);
    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Contact not found",
      });
    }

    if (!canManageUserResources(req.user, contact.userId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to delete this contact",
      });
    }

    await Promise.all([
      Contact.findByIdAndDelete(req.params.id),
      ContactGroup.updateMany({ contacts: contact._id }, { $pull: { contacts: contact._id } }),
    ]);

    return res.json({
      success: true,
      message: "Contact deleted successfully",
    });
  } catch (error) {
    console.error("Delete contact error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error deleting contact",
    });
  }
};

export const bulkDeleteContacts = async (req, res) => {
  try {
    const requestedIds = normalizeIdArray(req.body.contactIds || []);

    if (!requestedIds.length) {
      return res.status(400).json({
        success: false,
        message: "Select at least one contact to delete",
      });
    }

    const contacts = await Contact.find({ _id: { $in: requestedIds.map((contactId) => toObjectId(contactId)) } });
    if (!contacts.length) {
      return res.status(404).json({
        success: false,
        message: "No matching contacts found",
      });
    }

    const ownerId = normalizeId(contacts[0].userId);
    const belongsToOneOwner = contacts.every((contact) => normalizeId(contact.userId) === ownerId);

    if (!belongsToOneOwner || !canManageUserResources(req.user, ownerId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to delete these contacts",
      });
    }

    const objectIds = requestedIds.map((contactId) => toObjectId(contactId));

    await Promise.all([
      Contact.deleteMany({ _id: { $in: objectIds } }),
      ContactGroup.updateMany({ contacts: { $in: objectIds } }, { $pull: { contacts: { $in: objectIds } } }),
    ]);

    return res.json({
      success: true,
      deletedCount: requestedIds.length,
      message: "Contacts deleted successfully",
    });
  } catch (error) {
    console.error("Bulk delete contacts error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error deleting contacts",
    });
  }
};
