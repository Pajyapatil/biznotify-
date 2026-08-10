import mongoose from "mongoose";

const scheduleSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, "Schedule title is required"],
      trim: true,
    },
    message: {
      type: String,
      required: [true, "Message is required"],
    },
    date: {
      type: String,
      required: [true, "Date is required"],
    },
    time: {
      type: String,
      required: [true, "Time is required"],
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
    targetGroups: [{ type: mongoose.Schema.Types.ObjectId, ref: "ContactGroup" }],
    targetContacts: [{ type: mongoose.Schema.Types.ObjectId, ref: "Contact" }],
    mediaLink: { type: String, default: "" },
    mediaType: { type: String, enum: ["none", "image", "video", "unknown", "error"], default: "none" },
    audienceSize: { type: Number, default: 0 },
    status: { type: String, enum: ["scheduled", "sent", "failed"], default: "scheduled" },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

scheduleSchema.index({ userId: 1, date: 1, time: 1 });

const Schedule = mongoose.models.Schedule || mongoose.model("Schedule", scheduleSchema);
export default Schedule;
