import mongoose from "mongoose";

const contactSchema = new mongoose.Schema(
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
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    company: {
      type: String,
      trim: true,
      default: "",
    },
    notes: {
      type: String,
      default: "",
    },
    group: {
      type: String,
      trim: true,
      default: "General",
    },
    tags: {
      type: [String],
      default: [],
    },
    groups: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "ContactGroup",
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Compound index for unique contacts per user
contactSchema.index({ userId: 1, phone: 1 }, { unique: true });

const Contact = mongoose.models.Contact || mongoose.model("Contact", contactSchema);
export default Contact;
