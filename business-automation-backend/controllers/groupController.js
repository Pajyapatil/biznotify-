import ContactGroup from "../models/ContactGroup.js";
import { canManageUserResources, normalizeIdArray, toObjectId } from "../utils/dbHelpers.js";
import { syncContactGroupMemberships } from "../utils/contactGroupSync.js";

const serializeGroup = (group) => {
  const plainGroup = typeof group.toObject === "function" ? group.toObject() : group;
  const id = plainGroup._id?.toString?.() || plainGroup._id;

  return {
    ...plainGroup,
    id,
    _id: id,
    userId: plainGroup.userId?.toString?.() || plainGroup.userId,
    contacts: (plainGroup.contacts || []).map((contactId) => contactId?.toString?.() || contactId),
  };
};

const getOwnerId = (req, fallbackUserId) =>
  req.user.role === "admin" && fallbackUserId ? fallbackUserId : req.user.id;

export const getGroups = async (req, res) => {
  try {
    const ownerId = getOwnerId(req, req.query.userId);
    const query = req.user.role === "admin" && !req.query.userId ? {} : { userId: toObjectId(ownerId) };
    const groups = await ContactGroup.find(query).sort({ createdAt: -1 }).lean();

    return res.json({
      success: true,
      groups: groups.map(serializeGroup),
      count: groups.length,
    });
  } catch (error) {
    console.error("Get groups error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error fetching groups",
    });
  }
};

export const createGroup = async (req, res) => {
  try {
    const { name = "", description = "", contacts = [], color = "#6366f1", userId } = req.body;
    const ownerId = getOwnerId(req, userId);

    if (!name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Group name is required",
      });
    }

    if (!canManageUserResources(req.user, ownerId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to create this group",
      });
    }

    const group = await ContactGroup.create({
      userId: ownerId,
      name: name.trim(),
      description: description.trim(),
      contacts: normalizeIdArray(contacts),
      color,
    });

    await syncContactGroupMemberships(ownerId);

    return res.status(201).json({
      success: true,
      group: serializeGroup(group),
      message: "Group created successfully",
    });
  } catch (error) {
    console.error("Create group error:", error);

    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "Group with this name already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message || "Server error creating group",
    });
  }
};

export const updateGroup = async (req, res) => {
  try {
    const group = await ContactGroup.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found",
      });
    }

    if (!canManageUserResources(req.user, group.userId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to update this group",
      });
    }

    if (req.body.name !== undefined) {
      group.name = req.body.name.trim();
    }

    if (req.body.description !== undefined) {
      group.description = req.body.description.trim();
    }

    if (req.body.color !== undefined) {
      group.color = req.body.color;
    }

    if (req.body.contacts !== undefined) {
      group.contacts = normalizeIdArray(req.body.contacts);
    }

    await group.save();
    await syncContactGroupMemberships(group.userId);

    return res.json({
      success: true,
      group: serializeGroup(group),
      message: "Group updated successfully",
    });
  } catch (error) {
    console.error("Update group error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error updating group",
    });
  }
};

export const deleteGroup = async (req, res) => {
  try {
    const group = await ContactGroup.findById(req.params.id).lean();

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found",
      });
    }

    if (!canManageUserResources(req.user, group.userId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to delete this group",
      });
    }

    const ownerId = group.userId;
    await ContactGroup.findByIdAndDelete(req.params.id);
    await syncContactGroupMemberships(ownerId);

    return res.json({
      success: true,
      message: "Group deleted successfully",
    });
  } catch (error) {
    console.error("Delete group error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error deleting group",
    });
  }
};

export const addContactsToGroup = async (req, res) => {
  try {
    const { contactIds = [] } = req.body;
    const group = await ContactGroup.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found",
      });
    }

    if (!canManageUserResources(req.user, group.userId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    const uniqueContacts = normalizeIdArray([...(group.contacts || []), ...contactIds]);
    group.contacts = uniqueContacts;
    await group.save();
    await syncContactGroupMemberships(group.userId);

    return res.json({
      success: true,
      group: serializeGroup(group),
      message: "Contacts added to group",
    });
  } catch (error) {
    console.error("Add contacts to group error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error adding contacts",
    });
  }
};

export const removeContactsFromGroup = async (req, res) => {
  try {
    const { contactIds = [] } = req.body;
    const group = await ContactGroup.findById(req.params.id);

    if (!group) {
      return res.status(404).json({
        success: false,
        message: "Group not found",
      });
    }

    if (!canManageUserResources(req.user, group.userId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized",
      });
    }

    const nextContactIds = normalizeIdArray(group.contacts).filter(
      (contactId) => !normalizeIdArray(contactIds).includes(contactId)
    );
    group.contacts = nextContactIds;
    await group.save();
    await syncContactGroupMemberships(group.userId);

    return res.json({
      success: true,
      group: serializeGroup(group),
      message: "Contacts removed from group",
    });
  } catch (error) {
    console.error("Remove contacts from group error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error removing contacts",
    });
  }
};
