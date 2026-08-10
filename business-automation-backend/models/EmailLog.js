import mongoose from "mongoose";

const emailLogSchema = new mongoose.Schema(
  {
    to: {
      type: [String],
      required: true,
      default: [],
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      default: "",
    },
    html: {
      type: String,
      default: "",
    },
    replyTo: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    mode: {
      type: String,
      required: true,
      trim: true,
    },
    error: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    source: {
      type: String,
      default: "",
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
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
    inquiryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Inquiry",
      default: null,
    },
    emailType: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

emailLogSchema.index({ createdAt: -1 });
emailLogSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.models.EmailLog || mongoose.model("EmailLog", emailLogSchema);
