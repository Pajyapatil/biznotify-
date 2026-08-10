import cron from "node-cron";
import Campaign from "../models/Campaign.js";
import Schedule from "../models/Schedule.js";
import { resolveAudienceContacts } from "./audienceService.js";
import sendEmail from "./emailService.js";

// Suppress node-cron's warning about missed executions (e.g., when the computer wakes from sleep/hibernation)
const originalWarn = console.warn;
console.warn = function (message, ...args) {
  if (typeof message === "string" && message.includes("[NODE-CRON]") && message.includes("missed execution")) {
    return;
  }
  originalWarn.apply(console, [message, ...args]);
};

const sentStatuses = new Set(["sent", "failed"]);

export const parseScheduleDateTime = (date, time) => {
  if (!date || !time) {
    return null;
  }

  const trimmedTime = String(time).trim().toUpperCase();
  const amPmMatch = trimmedTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (amPmMatch) {
    let hours = Number(amPmMatch[1]);
    const minutes = Number(amPmMatch[2]);
    const period = amPmMatch[3];

    if (period === "PM" && hours !== 12) {
      hours += 12;
    }

    if (period === "AM" && hours === 12) {
      hours = 0;
    }

    return new Date(`${date}T${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`);
  }

  const normalizedTime = trimmedTime.length === 5 ? `${trimmedTime}:00` : trimmedTime;
  const parsed = new Date(`${date}T${normalizedTime}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const matchesTimeWindow = (schedule, now) => {
  const scheduledAt = parseScheduleDateTime(schedule.date, schedule.time);
  if (!scheduledAt) {
    return false;
  }

  const diffMs = now.getTime() - scheduledAt.getTime();
  return diffMs >= 0 && diffMs < 60000;
};

const createCampaignFromSchedule = (schedule, audienceSize, sentAt, status) => ({
  userId: schedule.userId,
  name: schedule.title,
  message: schedule.message,
  channel: schedule.channel,
  targetType: schedule.targetType,
  targetGroups: schedule.targetGroups || [],
  targetContacts: schedule.targetContacts || [],
  mediaLink: schedule.mediaLink || "",
  mediaType: schedule.mediaType || "none",
  audienceSize,
  status,
  scheduledFor: parseScheduleDateTime(schedule.date, schedule.time),
  sentAt,
});

const sendByChannel = async (schedule, contacts) => {
  switch (schedule.channel) {
    case "Email":
    case "All": {
      const recipients = contacts.map((contact) => contact.email).filter(Boolean);
      if (!recipients.length) {
        return { sentCount: 0, audienceSize: 0, mode: "no-recipients" };
      }

      const response = await sendEmail(
        recipients,
        schedule.title,
        schedule.message,
        `<h2>${schedule.message}</h2>`,
        {
          userId: schedule.userId,
          scheduleId: schedule.id || schedule._id,
          source: "schedule",
        }
      );
      return {
        sentCount: response?.[0]?.mode === "sendgrid" ? recipients.length : 0,
        audienceSize: recipients.length,
        mode: response?.[0]?.mode || "sendgrid",
      };
    }
    case "SMS":
    case "WhatsApp":
    default:
      return {
        sentCount: contacts.map((contact) => contact.phone).filter(Boolean).length,
        audienceSize: contacts.length,
        mode: "simulated",
      };
  }
};

export const processScheduleIfDue = async (scheduleId, now = new Date()) => {
  const schedule = await Schedule.findById(scheduleId);

  if (!schedule || sentStatuses.has(schedule.status) || !matchesTimeWindow(schedule, now)) {
    return null;
  }

  const contacts = await resolveAudienceContacts(schedule.userId, schedule.toObject());
  const delivery = await sendByChannel(schedule, contacts);
  const sentCount = delivery.sentCount;
  const nextStatus = sentCount > 0 ? "sent" : "failed";
  const sentAt = new Date();

  const updatedSchedule = await Schedule.findOneAndUpdate(
    { _id: scheduleId, status: { $nin: Array.from(sentStatuses) } },
    {
      $set: {
        status: nextStatus,
        sentAt,
        audienceSize: contacts.length,
      },
    },
    { new: true }
  );

  if (!updatedSchedule) {
    return null;
  }

  await Campaign.create(
    createCampaignFromSchedule(updatedSchedule, updatedSchedule.audienceSize || contacts.length, sentAt, nextStatus)
  );
  return updatedSchedule;
};

export const processDueSchedules = async (now = new Date()) => {
  const schedules = await Schedule.find({ status: { $nin: Array.from(sentStatuses) } }).lean();
  const dueSchedules = schedules.filter((entry) => matchesTimeWindow(entry, now));

  for (const schedule of dueSchedules) {
    await processScheduleIfDue(schedule._id, now);
  }
};

export const startScheduler = () => {
  console.log("Scheduler started");
  cron.schedule("* * * * *", async () => {
    try {
      await processDueSchedules();
    } catch (error) {
      console.error("Scheduler error:", error);
    }
  });
};
