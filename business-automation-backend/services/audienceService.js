import Contact from "../models/Contact.js";
import ContactGroup from "../models/ContactGroup.js";
import { normalizeIdArray, toObjectId } from "../utils/dbHelpers.js";

const fetchAllOwnerContactIds = async (ownerId) => {
  const contacts = await Contact.find({ userId: toObjectId(ownerId) }).select("_id").lean();
  return contacts.map((contact) => contact._id.toString());
};

const fetchGroupContactIds = async (ownerId, groupIds) => {
  if (!groupIds.length) {
    return [];
  }

  const groups = await ContactGroup.find({
    _id: { $in: groupIds.map(toObjectId) },
    userId: toObjectId(ownerId),
  })
    .select("contacts")
    .lean();

  return normalizeIdArray(groups.flatMap((group) => group.contacts || []));
};

export const resolveAudienceContactIds = async (ownerId, payload = {}) => {
  const targetType = payload.targetType || "all";

  switch (targetType) {
    case "contacts":
      return normalizeIdArray(payload.targetContacts || []);
    case "groups": {
      const preExpandedContactIds = normalizeIdArray(payload.targetContacts || []);
      if (preExpandedContactIds.length) {
        return preExpandedContactIds;
      }

      return fetchGroupContactIds(ownerId, normalizeIdArray(payload.targetGroups || []));
    }
    case "allGroups":
    case "all":
    case "allContacts":
    default:
      return fetchAllOwnerContactIds(ownerId);
  }
};

export const resolveAudienceContacts = async (ownerId, payload = {}) => {
  const targetType = payload.targetType || "all";

  if (targetType === "all" || targetType === "allContacts" || targetType === "allGroups") {
    return Contact.find({ userId: toObjectId(ownerId) }).lean();
  }

  const contactIds = await resolveAudienceContactIds(ownerId, payload);
  if (!contactIds.length) {
    return [];
  }

  return Contact.find({
    _id: { $in: contactIds.map(toObjectId) },
    userId: toObjectId(ownerId),
  }).lean();
};

export const countAudienceContacts = async (ownerId, payload = {}) => {
  const targetType = payload.targetType || "all";

  if (targetType === "all" || targetType === "allContacts" || targetType === "allGroups") {
    return Contact.countDocuments({ userId: toObjectId(ownerId) });
  }

  const contactIds = await resolveAudienceContactIds(ownerId, payload);
  return contactIds.length;
};
