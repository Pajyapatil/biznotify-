import express from "express";
import fileUpload from "express-fileupload";
import Contact from "../models/Contact.js";
import Campaign from "../models/Campaign.js";
import EmailLog from "../models/EmailLog.js";
import Inquiry from "../models/Inquiry.js";
import Schedule from "../models/Schedule.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import sendEmail from "../services/emailService.js";
import { canManageUserResources, toObjectId } from "../utils/dbHelpers.js";
import {
  extractMessageId,
  extractPrimaryEmailAddress,
  extractReplyContextFromAddresses,
  extractSenderDetails,
  parseInboundEnvelope,
  splitNameParts,
  stripQuotedReply,
} from "../utils/emailReplyRouting.js";

const router = express.Router();

const LANDING_SOURCE = "landing-contact";
const inboundEmailUpload = fileUpload({
  abortOnLimit: true,
  limits: { fileSize: 15 * 1024 * 1024 },
  parseNested: true,
  useTempFiles: false,
});

const canAccessInquiry = (requestUser, inquiry) => {
  if (!inquiry) {
    return false;
  }

  if (inquiry.source === LANDING_SOURCE) {
    return requestUser.role === "admin";
  }

  if (!inquiry.userId) {
    return requestUser.role === "admin";
  }

  return canManageUserResources(requestUser, inquiry.userId);
};

const validateInboundEmailRequest = (req, res, next) => {
  const expectedSecret = process.env.INBOUND_EMAIL_SECRET?.trim();

  if (!expectedSecret) {
    return next();
  }

  const providedSecret =
    req.query.token ||
    req.headers["x-inbound-email-secret"] ||
    req.body?.secret ||
    req.body?.token;

  if (providedSecret !== expectedSecret) {
    return res.status(401).json({ success: false, message: "Invalid inbound email secret" });
  }

  return next();
};

const findOwnedCampaign = async (ownerId, campaignId) => {
  if (!campaignId) {
    return null;
  }

  return Campaign.findOne({ _id: toObjectId(campaignId), userId: toObjectId(ownerId) }).select("name").lean();
};

const findOwnedSchedule = async (ownerId, scheduleId) => {
  if (!scheduleId) {
    return null;
  }

  return Schedule.findOne({ _id: toObjectId(scheduleId), userId: toObjectId(ownerId) }).select("title").lean();
};

router.post("/", async (req, res) => {
  try {
    const {
      firstName = "",
      lastName = "",
      email = "",
      phone = "",
      company = "",
      subject = "",
      message = "",
      preferredContact = "email",
      inquiryType = "general",
    } = req.body;

    if (!firstName.trim() || !lastName.trim() || !email.trim() || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "First name, last name, email, and message are required",
      });
    }

    const inquiry = await Inquiry.create({
      userId: null,
      contactId: null,
      source: "landing-contact",
      channel: "Email",
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      sender: `${firstName.trim()} ${lastName.trim()}`.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      company: company.trim(),
      subject: subject.trim(),
      message: message.trim(),
      preferredContact,
      inquiryType,
      category: inquiryType,
      priority: inquiryType === "support" ? "high" : "normal",
      read: false,
      status: "new",
      adminResponse: "",
      responseHistory: [],
    });

    return res.status(201).json({ success: true, inquiry });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Unable to save inquiry" });
  }
});

router.post("/inbound-email", inboundEmailUpload, validateInboundEmailRequest, async (req, res) => {
  try {
    const recipientAddresses = [
      ...parseInboundEnvelope(req.body.envelope),
      ...[req.body.to, req.body.cc, req.body.recipient].flatMap((value) => extractPrimaryEmailAddress(value) ? [value] : []),
    ];
    const replyContext = extractReplyContextFromAddresses(recipientAddresses);

    if (!replyContext?.userId) {
      return res.status(400).json({ success: false, message: "Unable to resolve reply owner" });
    }

    const sender = extractSenderDetails(req.body.from || req.body.sender || req.body.email);
    if (!sender.email) {
      return res.status(400).json({ success: false, message: "Sender email is required" });
    }

    const headers = req.body.headers || "";
    const externalMessageId = extractMessageId(headers);

    if (externalMessageId) {
      const existingInquiry = await Inquiry.findOne({ externalMessageId }).lean();
      if (existingInquiry) {
        return res.json({ success: true, inquiry: existingInquiry, duplicate: true });
      }
    }

    const ownerId = replyContext.userId;
    const [contact, campaign, schedule] = await Promise.all([
      Contact.findOne({ userId: toObjectId(ownerId), email: sender.email }).lean(),
      findOwnedCampaign(ownerId, replyContext.campaignId),
      findOwnedSchedule(ownerId, replyContext.scheduleId),
    ]);

    const senderName = contact?.name || sender.name;
    const { firstName, lastName } = splitNameParts(senderName);
    const subject = String(req.body.subject || "").trim();
    const cleanedMessage =
      stripQuotedReply(req.body.text || req.body.html || req.body.body || "", subject) ||
      "Reply received without readable message content.";

    const inquiry = await Inquiry.create({
      userId: toObjectId(ownerId),
      contactId: contact?._id || null,
      campaignId: campaign?._id || null,
      scheduleId: schedule?._id || null,
      source: "email-reply",
      channel: "Email",
      firstName,
      lastName,
      sender: senderName,
      email: sender.email,
      phone: contact?.phone || "",
      company: contact?.company || "",
      campaignName: campaign?.name || schedule?.title || "",
      recipientEmail: replyContext.address,
      subject: subject || `Reply from ${senderName}`,
      message: cleanedMessage,
      preferredContact: "email",
      inquiryType: "customer-reply",
      category: "customer-reply",
      priority: "normal",
      read: false,
      status: "new",
      adminResponse: "",
      externalMessageId,
      responseHistory: [],
    });

    return res.status(201).json({ success: true, inquiry });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Unable to process inbound reply" });
  }
});

router.post("/contact-reply", protect, async (req, res) => {
  try {
    const {
      userId,
      contactId = "",
      campaignId = "",
      scheduleId = "",
      campaignName = "",
      message = "",
      subject = "",
      channel = "Email",
      preferredContact = "email",
    } = req.body;

    if (!contactId || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Contact and reply message are required",
      });
    }

    const ownerId = req.user.role === "admin" && userId ? userId : req.user.id;
    if (!canManageUserResources(req.user, ownerId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to log this reply",
      });
    }

    const contact = await Contact.findById(contactId).lean();
    if (!contact) {
      return res.status(404).json({
        success: false,
        message: "Contact not found",
      });
    }

    if (!canManageUserResources(req.user, contact.userId)) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to use this contact",
      });
    }

    const [campaign, schedule] = await Promise.all([
      findOwnedCampaign(ownerId, campaignId),
      findOwnedSchedule(ownerId, scheduleId),
    ]);

    if (campaignId && !campaign) {
      return res.status(404).json({
        success: false,
        message: "Campaign not found",
      });
    }

    if (scheduleId && !schedule) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found",
      });
    }

    const { firstName, lastName } = splitNameParts(contact.name || "Customer");
    const inquiry = await Inquiry.create({
      userId: ownerId,
      contactId: contact._id,
      campaignId: campaign?._id || null,
      scheduleId: schedule?._id || null,
      source: "contact-reply",
      channel: channel || "Email",
      firstName,
      lastName,
      sender: contact.name || "Customer",
      email: contact.email || `${contact.phone || "reply"}@reply.biznotify.local`,
      phone: contact.phone || "",
      company: contact.company || "",
      campaignName: campaignName.trim() || campaign?.name || schedule?.title || "",
      recipientEmail: "",
      subject: subject.trim() || `${channel || "Email"} reply`,
      message: message.trim(),
      preferredContact,
      inquiryType: "customer-reply",
      category: "customer-reply",
      priority: "normal",
      read: false,
      status: "new",
      adminResponse: "",
      responseHistory: [],
    });

    return res.status(201).json({ success: true, inquiry });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Unable to save reply" });
  }
});

router.get("/", protect, async (req, res) => {
  try {
    const query =
      req.user.role === "admin"
        ? { source: LANDING_SOURCE }
        : { userId: toObjectId(req.user.id), source: { $ne: LANDING_SOURCE } };

    const inquiries = await Inquiry.find(query).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, inquiries });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Unable to load inquiries" });
  }
});

router.get("/email-log", protect, async (req, res) => {
  try {
    const emailLog = await EmailLog.find(
      req.user.role === "admin"
        ? {}
        : { userId: toObjectId(req.user.id), source: { $in: ["campaign", "schedule"] } }
    )
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, emailLog });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Unable to load email log" });
  }
});

router.delete("/email-log/:id", protect, async (req, res) => {
  try {
    const emailLog = await EmailLog.findById(req.params.id).lean();

    if (!emailLog) {
      return res.status(404).json({ success: false, message: "Fallback record not found" });
    }

    const canDelete =
      req.user.role === "admin" || (emailLog.userId && canManageUserResources(req.user, emailLog.userId));

    if (!canDelete) {
      return res.status(403).json({ success: false, message: "Not authorized to delete this record" });
    }

    await EmailLog.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: "Fallback record deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Unable to delete fallback record" });
  }
});

router.patch("/:id/read", protect, adminOnly, async (req, res) => {
  try {
    const inquiry = await Inquiry.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          read: true,
          status: "read",
        },
      },
      { new: true }
    );

    if (!inquiry) {
      return res.status(404).json({ success: false, message: "Inquiry not found" });
    }

    return res.json({ success: true, inquiry });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Unable to update inquiry" });
  }
});

router.post("/:id/respond", protect, async (req, res) => {
  try {
    const { message = "" } = req.body;
    if (!message.trim()) {
      return res.status(400).json({ success: false, message: "Response message is required" });
    }

    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry) {
      return res.status(404).json({ success: false, message: "Inquiry not found" });
    }

    if (!canAccessInquiry(req.user, inquiry)) {
      return res.status(403).json({ success: false, message: "Not authorized to respond to this message" });
    }

    if (inquiry.email) {
      await sendEmail(
        inquiry.email,
        inquiry.subject || `Response from ${req.user.name}`,
        message.trim(),
        `<p>${message.trim()}</p>`,
        {
          source: "inquiry-response",
          inquiryId: inquiry.id,
          userId: inquiry.userId || req.user.id,
          campaignId: inquiry.campaignId,
          scheduleId: inquiry.scheduleId,
        }
      );
    }

    inquiry.read = true;
    inquiry.status = "responded";
    inquiry.adminResponse = message.trim();
    inquiry.responseHistory.push({
      message: message.trim(),
      respondedBy: req.user.name,
      respondedById: req.user.id,
      respondedAt: new Date(),
    });
    await inquiry.save();

    return res.json({ success: true, inquiry });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Unable to send response" });
  }
});

router.delete("/:id", protect, async (req, res) => {
  try {
    const inquiry = await Inquiry.findById(req.params.id).lean();

    if (!inquiry) {
      return res.status(404).json({ success: false, message: "Inquiry not found" });
    }

    if (!canAccessInquiry(req.user, inquiry)) {
      return res.status(403).json({ success: false, message: "Not authorized to delete this message" });
    }

    const deleted = await Inquiry.findByIdAndDelete(req.params.id).lean();

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Inquiry not found" });
    }

    return res.json({ success: true, message: "Inquiry deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Unable to delete inquiry" });
  }
});

export default router;
