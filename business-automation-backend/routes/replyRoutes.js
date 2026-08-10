/**
 * routes/replyRoutes.js
 */

import express from "express";
import multer from "multer";
import Campaign from "../models/Campaign.js";
import Schedule from "../models/Schedule.js";
import User from "../models/User.js";
import CampaignReply from "../models/CampaignReply.js";
import { protect } from "../middleware/authMiddleware.js";
import sendEmail from "../services/emailService.js";
import {
  parseReplyToAddress,
  extractHeader,
  tryParseEnvelope,
  buildReplyToAddress,
} from "../utils/emailReplyRouting.js";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// ── Serializer ────────────────────────────────────────────────────────────────
const serialize = (doc) => {
  if (!doc) return null;
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  return { ...obj, id: String(obj._id), _id: String(obj._id) };
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/replies
// ─────────────────────────────────────────────────────────────────────────────
router.get("/", protect, async (req, res) => {
  try {
    const filter = req.user.role === "admin" ? {} : { userId: req.user._id };
    const replies = await CampaignReply.find(filter).sort({ createdAt: -1 }).lean();
    return res.json({ success: true, replies: replies.map(serialize), count: replies.length });
  } catch (err) {
    console.error("[replies] GET /:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/replies/debug-reply-to
// Shows what Reply-To address would be generated for a given userId+campaignId.
// Protected — only logged-in users. Use in browser or Postman to verify config.
//
// GET /api/replies/debug-reply-to?campaignId=<id>
// ─────────────────────────────────────────────────────────────────────────────
router.get("/debug-reply-to", protect, async (req, res) => {
  const { campaignId } = req.query;
  const userId = String(req.user._id || req.user.id);

  const replyTo = buildReplyToAddress({
    userId,
    campaignId: campaignId || "000000000000000000000001",
  });

  return res.json({
    success: true,
    inboundDomain:  process.env.INBOUND_DOMAIN || "(not set — replies won't be captured)",
    webhookSecret:  process.env.INBOUND_WEBHOOK_SECRET ? "(set)" : "(not set)",
    userId,
    campaignId:     campaignId || "(not provided)",
    replyToAddress: replyTo || "(empty — INBOUND_DOMAIN must be set in .env)",
    instructions: replyTo
      ? `Campaign emails will have Reply-To: ${replyTo}. When contacts reply, SendGrid routes to your webhook.`
      : "Set INBOUND_DOMAIN in .env to enable reply capture.",
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/replies/test-inject  (DEVELOPMENT ONLY)
// Manually creates a fake reply thread to test the Responses UI without
// needing SendGrid or a real inbound email.
//
// Body (JSON):
//   { contactName, contactEmail, subject, message, campaignId? }
//
// Protected — only works when NODE_ENV !== "production"
// ─────────────────────────────────────────────────────────────────────────────
router.post("/test-inject", protect, async (req, res) => {
  if (process.env.NODE_ENV === "production") {
    return res.status(403).json({ success: false, message: "Not available in production" });
  }

  try {
    const {
      contactName  = "Test Contact",
      contactEmail = "testcontact@example.com",
      subject      = "Test reply to campaign",
      message      = "Hi, I got your email and I am interested. Please tell me more.",
      campaignId   = null,
    } = req.body;

    const userId = String(req.user._id || req.user.id);

    let campaignName = "";
    if (campaignId) {
      const c = await Campaign.findById(campaignId).lean();
      if (c) campaignName = c.name || "";
    }

    // Find most recent campaign for this user if none specified
    if (!campaignName) {
      const recent = await Campaign.findOne({ userId: req.user._id })
        .sort({ createdAt: -1 }).lean();
      if (recent) {
        campaignName = recent.name || "";
      }
    }

    const thread = await CampaignReply.create({
      userId,
      campaignId:   campaignId || null,
      campaignName,
      contactName,
      contactEmail: contactEmail.toLowerCase(),
      channel:      "Email",
      subject,
      preview:      message.slice(0, 200),
      status:       "new",
      messages: [{
        direction: "contact",
        content:   message,
        sentAt:    new Date(),
        sentBy:    contactName,
        channel:   "Email",
      }],
    });

    return res.status(201).json({
      success: true,
      message: "Test reply injected — refresh the Responses page to see it.",
      reply: serialize(thread),
    });
  } catch (err) {
    console.error("[test-inject] Error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/replies/:id
// ─────────────────────────────────────────────────────────────────────────────
router.get("/:id", protect, async (req, res) => {
  try {
    const reply = await CampaignReply.findById(req.params.id);
    if (!reply) return res.status(404).json({ success: false, message: "Not found" });
    const ok = req.user.role === "admin" || String(reply.userId) === String(req.user._id);
    if (!ok) return res.status(403).json({ success: false, message: "Not authorized" });
    return res.json({ success: true, reply: serialize(reply) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/replies/:id/read
// ─────────────────────────────────────────────────────────────────────────────
router.patch("/:id/read", protect, async (req, res) => {
  try {
    const reply = await CampaignReply.findById(req.params.id);
    if (!reply) return res.status(404).json({ success: false, message: "Not found" });
    const ok = req.user.role === "admin" || String(reply.userId) === String(req.user._id);
    if (!ok) return res.status(403).json({ success: false, message: "Not authorized" });
    if (reply.status === "new") { reply.status = "read"; await reply.save(); }
    return res.json({ success: true, reply: serialize(reply) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/replies/:id/respond
// ─────────────────────────────────────────────────────────────────────────────
router.post("/:id/respond", protect, async (req, res) => {
  try {
    const { message } = req.body;
    if (!message?.trim())
      return res.status(400).json({ success: false, message: "Message is required" });

    const reply = await CampaignReply.findById(req.params.id);
    if (!reply) return res.status(404).json({ success: false, message: "Not found" });
    const ok = req.user.role === "admin" || String(reply.userId) === String(req.user._id);
    if (!ok) return res.status(403).json({ success: false, message: "Not authorized" });

    const responseMessage = message.trim();

    if (reply.contactEmail) {
      await sendEmail(
        reply.contactEmail,
        `Re: ${reply.subject || "Your message"}`,
        responseMessage,
        `<p>${responseMessage.replace(/\n/g, "<br>")}</p>`,
        {
          userId: String(reply.userId),
          campaignId: String(reply.campaignId || ""),
          source: "campaign-reply-response",
          emailType: "campaign-reply",
        }
      );
    }

    reply.messages.push({
      direction: "user",
      content:   responseMessage,
      sentAt:    new Date(),
      sentBy:    req.user.name || req.user.email || "Team",
      channel:   reply.channel,
    });
    reply.status = "responded";
    await reply.save();

    return res.json({ success: true, message: "Response sent and saved.", reply: serialize(reply) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/replies/:id
// ─────────────────────────────────────────────────────────────────────────────
router.delete("/:id", protect, async (req, res) => {
  try {
    const reply = await CampaignReply.findById(req.params.id);
    if (!reply) return res.status(404).json({ success: false, message: "Not found" });
    const ok = req.user.role === "admin" || String(reply.userId) === String(req.user._id);
    if (!ok) return res.status(403).json({ success: false, message: "Not authorized" });
    await reply.deleteOne();
    return res.json({ success: true, message: "Thread deleted." });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/replies/inbound-email — SendGrid Inbound Parse webhook (no auth)
// Multer parses multipart/form-data from SendGrid.
// ─────────────────────────────────────────────────────────────────────────────
router.post("/inbound-email", upload.any(), async (req, res) => {
  try {
    // 1. Verify webhook secret
    const secret = (process.env.INBOUND_WEBHOOK_SECRET || "").trim();
    if (secret && req.query.secret !== secret) {
      console.warn("[inbound-email] Bad webhook secret");
      return res.status(200).json({ success: false, message: "Unauthorized" });
    }

    const body = req.body || {};

    // 2. Extract SendGrid fields
    const fromRaw  = body.from    || "";
    const subject  = body.subject || "(no subject)";
    const textBody = body.text    || "";
    const toRaw    = body.to      || tryParseEnvelope(body.envelope, "to") || "";
    const messageId = extractHeader(body.headers, "Message-ID") || body["message-id"] || "";
    const inReplyTo = extractHeader(body.headers, "In-Reply-To") || body["in-reply-to"] || "";

    console.log("[inbound-email] from:", fromRaw, "| to:", toRaw, "| subject:", subject);

    // 3. Find reply+userId+itemId in To addresses
    const toAddresses = Array.isArray(toRaw)
      ? toRaw
      : String(toRaw).split(",").map((s) => s.trim()).filter(Boolean);

    let parsed = null;
    for (const addr of toAddresses) {
      parsed = parseReplyToAddress(addr);
      if (parsed) break;
    }

    // Also check envelope.to
    if (!parsed) {
      const envTo = tryParseEnvelope(body.envelope, "to");
      const envAddrs = Array.isArray(envTo) ? envTo : [envTo].filter(Boolean);
      for (const addr of envAddrs) {
        parsed = parseReplyToAddress(addr);
        if (parsed) break;
      }
    }

    if (!parsed) {
      console.warn("[inbound-email] No reply address found in:", toAddresses);
      return res.status(200).json({ success: false, message: "Could not route email" });
    }

    const { userId, itemId } = parsed;

    // 4. Verify user
    const user = await User.findById(userId).lean();
    if (!user) {
      console.warn("[inbound-email] User not found:", userId);
      return res.status(200).json({ success: false, message: "User not found" });
    }

    // 5. Resolve campaign or schedule
    let campaignName = "";
    let campaignId   = null;
    const campaign = await Campaign.findById(itemId).lean();
    if (campaign) {
      campaignId   = String(campaign._id);
      campaignName = campaign.name || "";
    } else {
      const schedule = await Schedule.findById(itemId).lean();
      if (schedule) campaignName = schedule.title || "";
    }

    // 6. Parse contact info from From header
    const angleMatch   = fromRaw.match(/<(.+?)>/);
    const contactEmail = (angleMatch ? angleMatch[1] : fromRaw).trim().toLowerCase();
    const nameMatch    = fromRaw.match(/^(.+?)\s*</);
    const contactName  = nameMatch ? nameMatch[1].trim() : contactEmail;
    const preview      = textBody.trim().slice(0, 200);

    // 7. De-duplicate by Message-ID
    const cleanMsgId = messageId.replace(/[<>]/g, "").trim();
    if (cleanMsgId) {
      const dup = await CampaignReply.findOne({ emailMessageId: cleanMsgId }).lean();
      if (dup) {
        console.log("[inbound-email] Duplicate, skipping:", cleanMsgId);
        return res.status(200).json({ success: true, message: "Duplicate skipped" });
      }
    }

    // 8. Find open thread or create new
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    let thread = await CampaignReply.findOne({
      userId,
      contactEmail,
      ...(campaignId ? { campaignId } : {}),
      status:    { $in: ["new", "read", "responded"] },
      createdAt: { $gte: sevenDaysAgo },
    }).sort({ createdAt: -1 });

    if (!thread) {
      thread = new CampaignReply({
        userId,
        campaignId:     campaignId || null,
        campaignName,
        contactName,
        contactEmail,
        channel:        "Email",
        subject,
        preview,
        status:         "new",
        emailMessageId: cleanMsgId || undefined,
        emailInReplyTo: inReplyTo.replace(/[<>]/g, "").trim(),
        messages:       [],
      });
    }

    // 9. Append message
    thread.messages.push({
      direction: "contact",
      content:   textBody.trim() || "(no content)",
      sentAt:    new Date(),
      sentBy:    contactName,
      channel:   "Email",
    });

    thread.preview = preview;
    if (!thread.emailMessageId && cleanMsgId) thread.emailMessageId = cleanMsgId;
    if (thread.status === "closed") thread.status = "new";
    if (thread.status !== "responded") thread.status = "new";

    await thread.save();

    console.log(`[inbound-email] ✓ Saved | from:${contactEmail} | user:${userId} | campaign:${campaignName || itemId}`);
    return res.status(200).json({ success: true, message: "Reply saved" });

  } catch (err) {
    console.error("[inbound-email] Error:", err);
    return res.status(200).json({ success: false, message: err.message });
  }
});

export default router;
