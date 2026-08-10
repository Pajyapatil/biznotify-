const toPlainObject = (record) => {
  if (!record) {
    return null;
  }

  if (typeof record.toObject === "function") {
    return record.toObject({ virtuals: false });
  }

  return { ...record };
};

const withAliases = (record) => {
  if (!record) {
    return null;
  }

  const plainRecord = toPlainObject(record);
  const id = plainRecord.id || plainRecord._id?.toString?.() || plainRecord._id;
  return {
    ...plainRecord,
    id,
    _id: id,
  };
};

export const serializeUser = (user) => {
  if (!user) {
    return null;
  }

  const plainUser = toPlainObject(user);
  const { password, resetPasswordToken, resetPasswordExpiresAt, ...safeUser } = plainUser;
  return withAliases(safeUser);
};

export const serializeUsers = (users = []) => users.map(serializeUser);

export const serializeContact = (contact) => withAliases(contact);
export const serializeContacts = (contacts = []) => contacts.map(serializeContact);

export const serializeCampaign = (campaign) => withAliases(campaign);
export const serializeCampaigns = (campaigns = []) => campaigns.map(serializeCampaign);

export const serializeSchedule = (schedule) => withAliases(schedule);
export const serializeSchedules = (schedules = []) => schedules.map(serializeSchedule);

export const serializeSubscription = (plan) => withAliases(plan);
export const serializeSubscriptions = (plans = []) => plans.map(serializeSubscription);
