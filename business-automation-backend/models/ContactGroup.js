import mongoose from "mongoose";

const contactGroupSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    description: String,
    contacts: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contact",
    }],
    color: {
      type: String,
      default: "#6366f1",
    },
  },
  { timestamps: true }
);

// Unique group name per user
contactGroupSchema.index({ userId: 1, name: 1 }, { unique: true });

export default mongoose.models.ContactGroup || mongoose.model("ContactGroup", contactGroupSchema);
