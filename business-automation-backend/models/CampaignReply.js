import mongoose from "mongoose";

/**
 * CampaignReply — stores inbound replies from contacts
 * who received a campaign message (email / WhatsApp / SMS).
 *
 * Created by:
 *   1. Inbound email webhook  (POST /api/replies/inbound-email)
 *   2. Manual creation by admin/user via the Responses page
 *   3. Future: WhatsApp / SMS webhook handlers
 */
const replyMessageSchema = new mongoose.Schema(
  {
    // "contact"  = message from the contact
    // "user"     = response sent back by the BizNotify user
    direction: {
      type: String,
      enum: ["contact", "user"],
      required: true,
    },
    content:     { type: String, required: true, trim: true },
    sentAt:      { type: Date,   default: () => new Date() },
    sentBy:      { type: String, default: "" }, // name / email of sender
    channel:     { type: String, default: "Email" },
  },
  { _id: true }
);

const campaignReplySchema = new mongoose.Schema(
  {
    // Which BizNotify user owns this reply thread
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Which campaign triggered this reply (optional — may not always be known)
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Campaign",
      default: null,
    },
    campaignName: { type: String, default: "" },

    // Contact details (the person who replied)
    contactName:  { type: String, default: "Unknown contact", trim: true },
    contactEmail: { type: String, default: "", lowercase: true, trim: true },
    contactPhone: { type: String, default: "", trim: true },
    channel:      { type: String, default: "Email" }, // WhatsApp | SMS | Email

    // The original inbound message that started the thread
    subject:      { type: String, default: "", trim: true },
    preview:      { type: String, default: "", trim: true }, // first 200 chars

    // Full conversation thread
    messages: [replyMessageSchema],

    // Status lifecycle
    // "new"        = unread, no response sent yet
    // "read"       = opened by the user
    // "responded"  = at least one "user" direction message sent
    // "closed"     = manually closed
    status: {
      type: String,
      enum: ["new", "read", "responded", "closed"],
      default: "new",
      index: true,
    },

    // Raw inbound email headers (for threading / de-dup)
    emailMessageId: { type: String, default: "", index: true },
    emailInReplyTo: { type: String, default: "" },

    // Inbound webhook raw payload — stored for debugging
    rawPayload: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

// Compound index: quick lookup of all threads for a user sorted by newest
campaignReplySchema.index({ userId: 1, createdAt: -1 });
// De-duplicate inbound emails by Message-ID header
campaignReplySchema.index({ emailMessageId: 1 }, { sparse: true });

export default mongoose.models.CampaignReply ||
  mongoose.model("CampaignReply", campaignReplySchema);