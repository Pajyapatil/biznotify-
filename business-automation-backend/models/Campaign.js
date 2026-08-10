import mongoose from "mongoose";

const campaignSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    channel: {
      type: String,
      enum: ["WhatsApp", "SMS", "Email", "All"],
      default: "WhatsApp",
    },
    targetType: {
      type: String,
      enum: ["all", "allContacts", "allGroups", "groups", "contacts"],
      default: "all",
    },
    targetGroups: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "ContactGroup",
      },
    ],
    targetContacts: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Contact",
      },
    ],
    mediaLink: {
      type: String,
      default: "",
    },
    mediaType: {
      type: String,
      enum: ["none", "image", "video", "unknown", "error"],
      default: "none",
    },
    audienceSize: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["draft", "scheduled", "sent", "failed"],
      default: "draft",
    },
    scheduledFor: {
      type: Date,
      default: null,
    },
    sentAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
campaignSchema.index({ userId: 1, createdAt: -1 });
campaignSchema.index({ status: 1, scheduledFor: 1 });

const Campaign = mongoose.models.Campaign || mongoose.model("Campaign", campaignSchema);
export default Campaign;
