import dotenv from "dotenv";
import mongoose from "mongoose";
import sgMail from "@sendgrid/mail";
import EmailLog from "../models/EmailLog.js";
import { buildReplyToAddress } from "../utils/emailReplyRouting.js";
import { normalizeId } from "../utils/dbHelpers.js";

dotenv.config();

const canUseSendGrid =
  Boolean(process.env.SENDGRID_API_KEY) &&
  Boolean(process.env.SENDER_EMAIL) &&
  (process.env.EMAIL_TRANSPORT || "sendgrid") === "sendgrid";

if (canUseSendGrid) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

const toList = (value) => (Array.isArray(value) ? value : [value]).filter(Boolean);

const toObjectIdOrNull = (value) => {
  const normalized = normalizeId(value);
  return mongoose.Types.ObjectId.isValid(normalized) ? normalized : null;
};

const logEmail = async ({ to, subject, text, html, mode, error = null, metadata = {}, replyTo = "" }) =>
  EmailLog.create({
    to: toList(to),
    subject,
    text,
    html,
    replyTo,
    mode,
    error,
    source: metadata.source || "",
    userId: toObjectIdOrNull(metadata.userId),
    campaignId: toObjectIdOrNull(metadata.campaignId),
    scheduleId: toObjectIdOrNull(metadata.scheduleId),
    inquiryId: toObjectIdOrNull(metadata.inquiryId),
    emailType: metadata.emailType || "",
  });

const sendEmail = async (to, subject, text, html, metadata = {}) => {
  const recipients = toList(to);
  const replyTo = buildReplyToAddress(metadata);

  if (!recipients.length) {
    throw new Error("At least one recipient is required");
  }

  if (!canUseSendGrid) {
    await logEmail({ to: recipients, subject, text, html, mode: "mock", metadata, replyTo });
    return [{ statusCode: 202, mode: "mock", accepted: recipients.length }];
  }

  try {
    const message = {
      to: recipients,
      from: process.env.SENDER_EMAIL,
      subject,
      text,
      html,
    };

    if (replyTo) {
      message.replyTo = replyTo;
    }

    const response = await sgMail.send(message);

    await logEmail({ to: recipients, subject, text, html, mode: "sendgrid", metadata, replyTo });
    return response;
  } catch (error) {
    await logEmail({
      to: recipients,
      subject,
      text,
      html,
      mode: "fallback",
      error: error.response?.body || error.message,
      metadata,
      replyTo,
    });

    return [{ statusCode: 202, mode: "fallback", accepted: recipients.length }];
  }
};

export default sendEmail;
