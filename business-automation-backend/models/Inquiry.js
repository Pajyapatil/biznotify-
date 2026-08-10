import mongoose from "mongoose";

const responseHistorySchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: true,
      trim: true,
    },
    respondedBy: {
      type: String,
      required: true,
      trim: true,
    },
    respondedById: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    respondedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const inquirySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    contactId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contact",
      default: null,
    },
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Campaign",
      default: null,
    },
    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Schedule",
      default: null,
    },
    source: {
      type: String,
      default: "landing-contact",
      trim: true,
    },
    channel: {
      type: String,
      default: "Email",
      trim: true,
    },
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    sender: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    company: {
      type: String,
      default: "",
      trim: true,
    },
    campaignName: {
      type: String,
      default: "",
      trim: true,
    },
    recipientEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    subject: {
      type: String,
      default: "",
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    preferredContact: {
      type: String,
      default: "email",
      trim: true,
    },
    inquiryType: {
      type: String,
      default: "general",
      trim: true,
    },
    category: {
      type: String,
      default: "general",
      trim: true,
    },
    priority: {
      type: String,
      enum: ["normal", "high"],
      default: "normal",
    },
    read: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["new", "read", "responded"],
      default: "new",
    },
    adminResponse: {
      type: String,
      default: "",
    },
    externalMessageId: {
      type: String,
      default: "",
      trim: true,
    },
    responseHistory: {
      type: [responseHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

inquirySchema.index({ createdAt: -1 });
inquirySchema.index({ email: 1, createdAt: -1 });
inquirySchema.index({ userId: 1, createdAt: -1 });
inquirySchema.index({ campaignId: 1, createdAt: -1 });
inquirySchema.index({ externalMessageId: 1 });

export default mongoose.models.Inquiry || mongoose.model("Inquiry", inquirySchema);
