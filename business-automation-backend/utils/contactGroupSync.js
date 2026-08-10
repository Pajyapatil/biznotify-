import Contact from "../models/Contact.js";
import ContactGroup from "../models/ContactGroup.js";
import { normalizeIdArray, toObjectId } from "./dbHelpers.js";

const DEFAULT_GROUP_NAME = "General";

const buildGroupMembershipMap = (groups = []) =>
  groups.reduce((accumulator, group) => {
    const groupId = group?._id?.toString?.() || group?._id;
    const groupName = group?.name?.trim();

    if (!groupId || !groupName) {
      return accumulator;
    }

    normalizeIdArray(group.contacts || []).forEach((contactId) => {
      const entry = accumulator.get(contactId) || { groupIds: [], groupNames: [] };
      entry.groupIds.push(groupId);
      entry.groupNames.push(groupName);
      accumulator.set(contactId, entry);
    });

    return accumulator;
  }, new Map());

export const syncContactGroupMemberships = async (userId, contactIds = []) => {
  const normalizedUserId = toObjectId(userId);
  const scopedContactIds = normalizeIdArray(contactIds);

  const contactQuery = { userId: normalizedUserId };
  if (scopedContactIds.length) {
    contactQuery._id = { $in: scopedContactIds.map((contactId) => toObjectId(contactId)) };
  }

  const [groups, contacts] = await Promise.all([
    ContactGroup.find({ userId: normalizedUserId }).lean(),
    Contact.find(contactQuery),
  ]);

  const membershipMap = buildGroupMembershipMap(groups);

  await Promise.all(
    contacts.map(async (contact) => {
      const membership = membershipMap.get(contact.id) || { groupIds: [], groupNames: [] };
      const hasExistingManagedGroups = Array.isArray(contact.groups) && contact.groups.length > 0;
      const fallbackGroupName =
        membership.groupNames.length > 0
          ? membership.groupNames.join(", ")
          : hasExistingManagedGroups
            ? DEFAULT_GROUP_NAME
            : contact.group?.trim() || DEFAULT_GROUP_NAME;

      contact.groups = membership.groupIds;
      contact.group = fallbackGroupName;
      await contact.save();
    })
  );
};
