import Schedule from "../models/Schedule.js";
import { countAudienceContacts } from "../services/audienceService.js";
import { parseScheduleDateTime, processScheduleIfDue } from "../services/schedulerService.js";
import { canManageUserResources, normalizeIdArray, toObjectId } from "../utils/dbHelpers.js";
import { serializeSchedule, serializeSchedules } from "../utils/serializers.js";

const buildSchedulePayload = async (requestUser, body, existingSchedule = null) => {
  const merged = { ...(existingSchedule || {}), ...(body || {}) };
  const ownerId =
    requestUser.role === "admin" && merged.userId ? merged.userId : existingSchedule?.userId || requestUser.id;
  const targetGroups = normalizeIdArray(merged.targetGroups || existingSchedule?.targetGroups || []);
  const targetContacts = normalizeIdArray(
    merged.targetContacts !== undefined ? merged.targetContacts : existingSchedule?.targetContacts || []
  );
  const targetType = merged.targetType || existingSchedule?.targetType || "all";

  return {
    userId: ownerId,
    title: merged.title?.trim() || "",
    message: merged.message?.trim() || "",
    date: merged.date || "",
    time: merged.time || "",
    channel: merged.channel || existingSchedule?.channel || "WhatsApp",
    targetType,
    targetGroups,
    targetContacts,
    mediaLink: merged.mediaLink ?? existingSchedule?.mediaLink ?? "",
    mediaType: merged.mediaType ?? existingSchedule?.mediaType ?? "none",
    audienceSize: await countAudienceContacts(ownerId, {
      targetType,
      targetGroups,
      targetContacts,
    }),
    status: merged.status || existingSchedule?.status || "scheduled",
    sentAt: merged.sentAt ? new Date(merged.sentAt) : existingSchedule?.sentAt || null,
  };
};

export const getSchedules = async (req, res) => {
  try {
    const ownerId = req.user.role === "admin" && req.query.userId ? req.query.userId : req.user.id;
    const schedules = await Schedule.find({ userId: toObjectId(ownerId) }).lean();
    schedules.sort((a, b) => {
      const dateA = parseScheduleDateTime(a.date, a.time) || new Date(0);
      const dateB = parseScheduleDateTime(b.date, b.time) || new Date(0);
      return dateA - dateB;
    });

    return res.json({ success: true, schedules: serializeSchedules(schedules) });
  } catch (error) {
    console.error("Get schedules error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const getSchedulesByUser = async (req, res) => {
  if (!canManageUserResources(req.user, req.params.userId)) {
    return res.status(403).json({ success: false, message: "Not authorized" });
  }

  req.query.userId = req.params.userId;
  return getSchedules(req, res);
};

export const createSchedule = async (req, res) => {
  try {
    const schedulePayload = await buildSchedulePayload(req.user, req.body);

    if (!schedulePayload.title || !schedulePayload.message || !schedulePayload.date || !schedulePayload.time) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    if (!canManageUserResources(req.user, schedulePayload.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    const schedule = await Schedule.create(schedulePayload);
    await processScheduleIfDue(schedule.id);

    return res.status(201).json({ success: true, schedule: serializeSchedule(schedule) });
  } catch (error) {
    console.error("Create schedule error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const updateSchedule = async (req, res) => {
  try {
    const existing = await Schedule.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }

    if (!canManageUserResources(req.user, existing.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    const updatedValues = await buildSchedulePayload(req.user, req.body, existing.toObject());
    Object.assign(existing, updatedValues);
    await existing.save();
    await processScheduleIfDue(existing.id);

    return res.json({ success: true, schedule: serializeSchedule(existing) });
  } catch (error) {
    console.error("Update schedule error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const deleteSchedule = async (req, res) => {
  try {
    const existing = await Schedule.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ success: false, message: "Schedule not found" });
    }

    if (!canManageUserResources(req.user, existing.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    await Schedule.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: "Schedule deleted" });
  } catch (error) {
    console.error("Delete schedule error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};
