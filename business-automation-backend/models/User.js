import mongoose from "mongoose";
import { DEFAULT_WORKSPACE_SETTINGS } from "../utils/defaultData.js";

const workspaceSettingsSchema = new mongoose.Schema(
  {
    platformName: { type: String, default: DEFAULT_WORKSPACE_SETTINGS.platformName },
    supportEmail: { type: String, default: DEFAULT_WORKSPACE_SETTINGS.supportEmail },
    timezone:     { type: String, default: DEFAULT_WORKSPACE_SETTINGS.timezone },
    defaultChannel: {
      type: String,
      enum: ["WhatsApp", "SMS", "Email", "All"],
      default: DEFAULT_WORKSPACE_SETTINGS.defaultChannel,
    },
    quietHours: { type: String, default: DEFAULT_WORKSPACE_SETTINGS.quietHours },
  },
  { _id: false }
);

const subscriptionDetailsSchema = new mongoose.Schema(
  {
    subscribedAt:    { type: Date,   default: null },
    planEndDate:     { type: Date,   default: null },
    transactionId:   { type: String, default: "" },
    transactionDate: { type: Date,   default: null },
    billingCycle:    { type: String, default: "month" },
    amount:          { type: Number, default: 0 },
    currency:        { type: String, default: "INR" },
    upgradedFrom:    { type: String, default: "" },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    organization: { type: String, required: true, trim: true },
    address: { type: String, default: "", trim: true },
    contact: { type: String, default: "", trim: true },
    status: { type: String, enum: ["active", "inactive"], default: "active" },

    // ── Email verification ────────────────────────────────────────────────
    isEmailVerified:            { type: Boolean, default: false },
    emailVerificationToken:     { type: String,  default: null },
    emailVerificationExpiresAt: { type: Date,    default: null },

    // ── Subscription ──────────────────────────────────────────────────────
    // "inactive" → brand-new user, never purchased a plan
    // "active"   → paid plan, planEndDate is in the future
    // "expired"  → had a plan, planEndDate has now passed
    // NO "trial" is there  — every user must purchase one of the 3 plans.
    subscriptionStatus: {
      type: String,
      enum: ["active", "inactive", "expired"],
      default: "inactive",
    },

    // null = no plan ever purchased. Set to a real planId only after payment.
    subscriptionPlan: {
      type: String,
      default: null,
      trim: true,
    },

    subscriptionDetails: {
      type: subscriptionDetailsSchema,
      default: () => ({
        subscribedAt:    null,
        planEndDate:     null,
        transactionId:   "",
        transactionDate: null,
        billingCycle:    "month",
        amount:          0,
        currency:        "INR",
        upgradedFrom:    "",
      }),
    },

    workspaceSettings: {
      type: workspaceSettingsSchema,
      default: () => ({ ...DEFAULT_WORKSPACE_SETTINGS }),
    },

    resetPasswordToken:    { type: String, default: null },
    resetPasswordExpiresAt:{ type: Date,   default: null },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", userSchema);