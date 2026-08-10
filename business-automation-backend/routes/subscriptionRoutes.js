import express from "express";
import { randomUUID } from "crypto";
import crypto from "crypto";
import Razorpay from "razorpay";
import Subscription from "../models/Subscription.js";
import User from "../models/User.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import {
  serializeSubscription,
  serializeSubscriptions,
  serializeUser,
} from "../utils/serializers.js";

const router = express.Router();

// ── Lazy Razorpay getter ──────────────────────────────────────────────────────
// Instantiated on first use so .env is guaranteed to be loaded.
// Trims whitespace/newlines that can silently corrupt copied keys.
let _razorpayInstance = null;

const getRazorpay = () => {
  const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();

  if (!keyId || !keySecret) {
    throw new Error(
      "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set in .env. " +
        "Make sure you have copied the correct Test or Live keys from the Razorpay dashboard."
    );
  }

  // Re-instantiate if keys changed (e.g., hot-reload in dev)
  if (
    !_razorpayInstance ||
    _razorpayInstance.key_id !== keyId
  ) {
    _razorpayInstance = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  return _razorpayInstance;
};

// ── Helpers ───────────────────────────────────────────────────────────────────
const addPlanDuration = (date, period = "month") => {
  const nextDate = new Date(date);
  if (period === "year") {
    nextDate.setFullYear(nextDate.getFullYear() + 1);
    return nextDate;
  }
  nextDate.setMonth(nextDate.getMonth() + 1);
  return nextDate;
};

const buildSubscriptionDetails = (user, plan) => {
  const existing = user?.subscriptionDetails || {};
  const baseDate = existing.subscribedAt || user?.createdAt || new Date();
  return {
    subscribedAt: existing.subscribedAt || baseDate,
    planEndDate:
      existing.planEndDate ||
      addPlanDuration(baseDate, plan?.period || "month"),
    transactionId: existing.transactionId || "",
    transactionDate: existing.transactionDate || null,
    billingCycle: existing.billingCycle || plan?.period || "month",
    amount: existing.amount || Number(plan?.price) || 0,
    currency: existing.currency || "INR",
    upgradedFrom: existing.upgradedFrom || "",
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/subscription/plans
// ─────────────────────────────────────────────────────────────────────────────
router.get("/plans", async (_req, res) => {
  try {
    const plans = await Subscription.find()
      .sort({ price: 1, createdAt: 1 })
      .lean();
    return res.json({ success: true, plans: serializeSubscriptions(plans) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/subscription/plans
// ─────────────────────────────────────────────────────────────────────────────
router.put("/plans", protect, adminOnly, async (req, res) => {
  try {
    const plans = Array.isArray(req.body.plans) ? req.body.plans : [];
    const planIds = plans.map((plan) => plan.id).filter(Boolean);

    await Subscription.deleteMany(
      planIds.length ? { id: { $nin: planIds } } : {}
    );

    await Promise.all(
      plans.map((plan) =>
        Subscription.findOneAndUpdate(
          { id: plan.id },
          {
            $set: {
              name: plan.name,
              price: Number(plan.price) || 0,
              period: plan.period || "month",
              features: Array.isArray(plan.features) ? plan.features : [],
              popular: Boolean(plan.popular),
              color: plan.color || "#0ea5e9",
            },
          },
          { upsert: true, new: true, runValidators: true }
        )
      )
    );

    const savedPlans = await Subscription.find()
      .sort({ price: 1, createdAt: 1 })
      .lean();
    return res.json({
      success: true,
      plans: serializeSubscriptions(savedPlans),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/subscription/user-plan/:userId
// ─────────────────────────────────────────────────────────────────────────────
router.get("/user-plan/:userId", protect, async (req, res) => {
  try {
    const canAccess =
      req.user.role === "admin" || req.user.id === req.params.userId;
    if (!canAccess) {
      return res
        .status(403)
        .json({ success: false, message: "Not authorized" });
    }

    const user = await User.findById(req.params.userId).lean();
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const planDetails = await Subscription.findOne({
      id: user.subscriptionPlan || "basic",
    }).lean();
    const subscriptionDetails = buildSubscriptionDetails(user, planDetails);

    return res.json({
      success: true,
      plan: user.subscriptionPlan || "basic",
      user: serializeUser(user),
      planDetails: serializeSubscription(planDetails),
      subscriptionDetails,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/subscription/user-plan  (admin direct assign)
// ─────────────────────────────────────────────────────────────────────────────
router.post("/user-plan", protect, async (req, res) => {
  try {
    const { userId, planId } = req.body;
    const canAccess =
      req.user.role === "admin" || req.user.id === userId;
    if (!canAccess) {
      return res
        .status(403)
        .json({ success: false, message: "Not authorized" });
    }

    let plan = null;
    if (planId) {
      plan = await Subscription.findOne({ id: planId }).lean();
      if (!plan) {
        return res
          .status(404)
          .json({ success: false, message: "Plan not found" });
      }
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const previousPlan = user.subscriptionPlan || "basic";
    const now = new Date();

    user.subscriptionPlan = planId || "basic";
    user.subscriptionStatus = planId ? "active" : "inactive";
    user.subscriptionDetails = {
      subscribedAt: now,
      planEndDate: addPlanDuration(now, plan?.period || "month"),
      transactionId: `TXN-${randomUUID().slice(0, 8).toUpperCase()}`,
      transactionDate: now,
      billingCycle: plan?.period || "month",
      amount: Number(plan?.price) || 0,
      currency: "INR",
      upgradedFrom:
        previousPlan !== (planId || "basic") ? previousPlan : "",
    };
    await user.save();

    const updatedUser = user.toObject();
    const planDetails = await Subscription.findOne({
      id: user.subscriptionPlan,
    }).lean();

    return res.json({
      success: true,
      message: "Plan updated",
      user: serializeUser(updatedUser),
      plan: user.subscriptionPlan,
      planDetails: serializeSubscription(planDetails),
      subscriptionDetails: buildSubscriptionDetails(updatedUser, planDetails),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/subscription/create-order
// ─────────────────────────────────────────────────────────────────────────────
router.post("/create-order", protect, async (req, res) => {
  try {
    const { planId, userId } = req.body;

    if (!planId || !userId) {
      return res.status(400).json({
        success: false,
        message: "planId and userId are required",
      });
    }

    // Normalise userId for comparison — req.user.id may be a string while
    // userId from the body might differ in type; compare as strings.
    const canAccess =
      req.user.role === "admin" ||
      String(req.user.id) === String(userId) ||
      String(req.user._id) === String(userId);

    if (!canAccess) {
      return res
        .status(403)
        .json({ success: false, message: "Not authorized" });
    }

    const plan = await Subscription.findOne({ id: planId }).lean();
    if (!plan) {
      return res
        .status(404)
        .json({ success: false, message: "Plan not found" });
    }

    const user = await User.findById(userId).lean();
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    // ── Razorpay: validate keys before calling the API ────────────────────
    const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();

    if (!keyId || !keySecret) {
      console.error(
        "[create-order] Missing Razorpay keys in .env. " +
          "Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET."
      );
      return res.status(500).json({
        success: false,
        message:
          "Payment gateway is not configured. Please contact support.",
      });
    }

    // Key sanity-check: Test keys start with "rzp_test_", Live with "rzp_live_"
    if (!keyId.startsWith("rzp_test_") && !keyId.startsWith("rzp_live_")) {
      console.error(
        "[create-order] RAZORPAY_KEY_ID does not look valid:",
        keyId
      );
      return res.status(500).json({
        success: false,
        message:
          "Payment gateway key appears invalid. Please check your .env file.",
      });
    }

    const razorpay = getRazorpay();

    const order = await razorpay.orders.create({
      amount: Math.round(Number(plan.price) * 100), // paise
      currency: "INR",
      receipt: `rcpt_${String(userId).slice(-6)}_${Date.now()}`,
      notes: { planId, userId: String(userId) },
    });

    return res.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      prefill: {
        name: user.name,
        email: user.email,
        contact: user.contact || "",
      },
    });
  } catch (error) {
    // Surface Razorpay's own error descriptions clearly
    const razorpayDesc =
      error?.error?.description || error?.statusCode
        ? `Razorpay error (${error.statusCode}): ${error.error?.description}`
        : null;

    console.error(
      "[create-order] Error:",
      razorpayDesc || error.message || error
    );

    // 401 from Razorpay = bad API keys
    if (error?.statusCode === 401) {
      return res.status(500).json({
        success: false,
        message:
          "Payment gateway authentication failed. Please verify your RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the .env file match the keys shown on the Razorpay dashboard.",
      });
    }

    return res
      .status(500)
      .json({ success: false, message: razorpayDesc || error.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/subscription/verify-payment
// ─────────────────────────────────────────────────────────────────────────────
router.post("/verify-payment", protect, async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      planId,
      userId,
    } = req.body;

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      !planId ||
      !userId
    ) {
      return res.status(400).json({
        success: false,
        message: "Missing required payment fields",
      });
    }

    const canAccess =
      req.user.role === "admin" ||
      String(req.user.id) === String(userId) ||
      String(req.user._id) === String(userId);

    if (!canAccess) {
      return res
        .status(403)
        .json({ success: false, message: "Not authorized" });
    }

    // Verify HMAC-SHA256 signature
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed. Invalid signature.",
      });
    }

    const plan = await Subscription.findOne({ id: planId }).lean();
    if (!plan) {
      return res
        .status(404)
        .json({ success: false, message: "Plan not found" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const previousPlan = user.subscriptionPlan || "basic";
    const now = new Date();

    user.subscriptionPlan = planId;
    user.subscriptionStatus = "active";
    user.subscriptionDetails = {
      subscribedAt: now,
      planEndDate: addPlanDuration(now, plan.period || "month"),
      transactionId: razorpay_payment_id,
      transactionDate: now,
      billingCycle: plan.period || "month",
      amount: Number(plan.price) || 0,
      currency: "INR",
      upgradedFrom: previousPlan !== planId ? previousPlan : "",
    };
    await user.save();

    const updatedUser = user.toObject();
    const planDetails = await Subscription.findOne({
      id: user.subscriptionPlan,
    }).lean();

    return res.json({
      success: true,
      message: "Subscription activated successfully.",
      user: serializeUser(updatedUser),
      plan: user.subscriptionPlan,
      planDetails: serializeSubscription(planDetails),
      subscriptionDetails: buildSubscriptionDetails(updatedUser, planDetails),
    });
  } catch (error) {
    console.error("[verify-payment] Error:", error.message || error);
    return res
      .status(500)
      .json({ success: false, message: error.message });
  }
});

export default router;