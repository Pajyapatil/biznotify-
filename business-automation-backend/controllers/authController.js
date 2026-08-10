import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import Campaign from "../models/Campaign.js";
import Contact from "../models/Contact.js";
import ContactGroup from "../models/ContactGroup.js";
import EmailLog from "../models/EmailLog.js";
import Inquiry from "../models/Inquiry.js";
import Schedule from "../models/Schedule.js";
import User from "../models/User.js";
import { DEFAULT_WORKSPACE_SETTINGS } from "../utils/defaultData.js";
import { canManageUserResources, normalizeId, toObjectId } from "../utils/dbHelpers.js";
import { serializeUser, serializeUsers } from "../utils/serializers.js";
import generateToken from "../utils/generateToken.js";
import sendEmail from "../services/emailService.js";

const RESET_TOKEN_TTL_MS = 1000 * 60 * 60;         // 1 hour
const VERIFY_TOKEN_TTL_MS = 1000 * 60 * 60 * 24;   // 24 hours

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

const buildResetPasswordUrl = (token) => {
  const frontendBase = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
  return `${frontendBase}/reset-password/${token}`;
};

const buildVerifyEmailUrl = (token) => {
  const frontendBase = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
  return `${frontendBase}/verify-email/${token}`;
};

const normalizeWorkspaceSettings = (settings = {}) => ({
  ...DEFAULT_WORKSPACE_SETTINGS,
  ...(settings || {}),
});

// ── Email verification helpers ───────────────────────────────────────────────

const createVerificationToken = () => {
  const rawToken = randomBytes(32).toString("hex");
  return { rawToken, hashedToken: hashToken(rawToken) };
};

const sendVerificationEmail = async (user, rawToken) => {
  const verifyUrl = buildVerifyEmailUrl(rawToken);
  const subject = "Verify your email – BizNotify";
  const text = [
    `Hi ${user.name || "there"},`,
    "",
    "Welcome to BizNotify! Please verify your email address to activate your account.",
    `Verify here: ${verifyUrl}`,
    "",
    "This link expires in 24 hours.",
    "If you did not create an account, you can safely ignore this email.",
  ].join("\n");

  const html = [
    `<p>Hi ${user.name || "there"},</p>`,
    "<p>Welcome to BizNotify! Please verify your email address to activate your account.</p>",
    `<p><a href="${verifyUrl}" style="display:inline-block;padding:12px 24px;background:#4f46e5;color:#fff;border-radius:6px;text-decoration:none;font-weight:600;">Verify Email Address</a></p>`,
    `<p>Or copy this link: ${verifyUrl}</p>`,
    "<p>This link expires in 24 hours.</p>",
    "<p>If you did not create an account, you can safely ignore this email.</p>",
  ].join("");

  return sendEmail(user.email, subject, text, html, {
    source: "email-verification",
    userId: user.id || user._id,
    emailType: "email-verification",
  });
};

// ── Controllers ──────────────────────────────────────────────────────────────

export const registerUser = async (req, res) => {
  try {
    const { name, email, password, organization, address = "", contact = "" } = req.body;

    if (!name || !email || !password || !organization) {
      return res.status(400).json({
        success: false,
        message: "Name, email, password, and organization are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail }).lean();

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists with this email",
      });
    }

    const { rawToken, hashedToken } = createVerificationToken();

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 10),
      role: "user",
      organization: organization.trim(),
      address: address.trim(),
      contact: contact.trim(),
      status: "active",
      isEmailVerified: false,
      emailVerificationToken: hashedToken,
      emailVerificationExpiresAt: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
      // ── Subscription: new users start with NO plan ─────────────────────
      // "inactive" = never purchased; null = no planId chosen yet.
      // These are set to a real value only after a successful Razorpay payment.
      subscriptionStatus: "inactive",
      subscriptionPlan: null,
      // ──────────────────────────────────────────────────────────────────
      workspaceSettings: normalizeWorkspaceSettings(),
    });

    try {
      await sendVerificationEmail(user, rawToken);
    } catch (emailError) {
      console.error("Verification email send error:", emailError);
    }

    return res.status(201).json({
      success: true,
      message: "Registration successful. Please check your email to verify your account.",
      email: user.email,
    });
  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Server error during registration",
    });
  }
};

export const checkEmailToken = async (req, res) => {
  try {
    const rawParam = req.params.token || "";
    if (!rawParam) {
      return res.status(400).json({ success: false, message: "No verification token provided." });
    }

    const hashedToken = hashToken(rawParam);
    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpiresAt: { $gt: new Date() },
    }).lean();

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "This verification link is invalid or has expired.",
      });
    }

    if (user.isEmailVerified) {
      return res.json({
        success: true,
        alreadyVerified: true,
        message: "Your email is already verified. You can log in.",
      });
    }

    return res.json({
      success: true,
      alreadyVerified: false,
      message: "Token is valid. Click below to verify your email.",
    });
  } catch (error) {
    console.error("Check email token error:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to validate token" });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const rawParam = req.params.token || "";
    if (!rawParam) {
      return res.status(400).json({ success: false, message: "No verification token provided." });
    }

    const hashedToken = hashToken(rawParam);
    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "This verification link is invalid or has already been used.",
      });
    }

    if (user.isEmailVerified) {
      return res.json({ success: true, message: "Email is already verified. You can log in." });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpiresAt = null;
    await user.save();

    return res.json({ success: true, message: "Email verified successfully. You can now log in." });
  } catch (error) {
    console.error("Email verification error:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to verify email" });
  }
};

export const resendVerificationEmail = async (req, res) => {
  try {
    const normalizedEmail = req.body.email?.trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    const user = await User.findOne({ email: normalizedEmail });

    if (!user || user.isEmailVerified) {
      return res.json({
        success: true,
        message: "If this email is registered and unverified, a new link has been sent.",
      });
    }

    const { rawToken, hashedToken } = createVerificationToken();
    user.emailVerificationToken = hashedToken;
    user.emailVerificationExpiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_MS);
    await user.save();

    try {
      await sendVerificationEmail(user, rawToken);
    } catch (emailError) {
      console.error("Resend verification email error:", emailError);
    }

    return res.json({
      success: true,
      message: "If this email is registered and unverified, a new link has been sent.",
    });
  } catch (error) {
    console.error("Resend verification error:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to resend verification email" });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    if (user.status === "inactive") {
      return res.status(401).json({
        success: false,
        message: "Your account is inactive. Please contact support.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    if (!user.isEmailVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email address before logging in.",
        emailUnverified: true,
        email: user.email,
      });
    }

    const serializedUser = serializeUser(user);
    const token = generateToken(serializedUser.id);
    return res.json({ success: true, message: "Login successful", user: serializedUser, token });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error during login" });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const normalizedEmail = req.body.email?.trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ success: false, message: "Email is required" });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.json({
        success: true,
        message: "If an account exists for this email, a reset link has been sent.",
      });
    }

    const rawToken = randomBytes(32).toString("hex");
    user.resetPasswordToken = hashToken(rawToken);
    user.resetPasswordExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await user.save();

    const resetUrl = buildResetPasswordUrl(rawToken);
    const subject = "Reset your BizNotify password";
    const text = [
      `Hi ${user.name || "there"},`,
      "",
      "We received a request to reset your BizNotify password.",
      `Reset it here: ${resetUrl}`,
      "",
      "This link expires in 1 hour.",
      "If you did not request this change, you can safely ignore this email.",
    ].join("\n");

    const html = [
      `<p>Hi ${user.name || "there"},</p>`,
      "<p>We received a request to reset your BizNotify password.</p>",
      `<p><a href="${resetUrl}">Reset your password</a></p>`,
      "<p>This link expires in 1 hour.</p>",
      "<p>If you did not request this change, you can safely ignore this email.</p>",
    ].join("");

    const deliveryResponse = await sendEmail(user.email, subject, text, html, {
      source: "password-reset",
      userId: user.id,
      emailType: "password-reset",
    });

    const transportMode = Array.isArray(deliveryResponse)
      ? deliveryResponse[0]?.mode
      : undefined;

    return res.json({
      success: true,
      message: "If an account exists for this email, a reset link has been sent.",
      ...(transportMode === "mock" || transportMode === "fallback"
        ? { previewUrl: resetUrl, expiresAt: user.resetPasswordExpiresAt?.toISOString() }
        : {}),
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to process forgot password request" });
  }
};

export const validateResetPasswordToken = async (req, res) => {
  try {
    const resetPasswordToken = hashToken(req.params.token || "");
    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).lean();

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "This password reset link is invalid or has expired.",
      });
    }

    return res.json({ success: true, message: "Reset token is valid." });
  } catch (error) {
    console.error("Validate reset token error:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to validate reset token" });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { password = "" } = req.body;
    if (password.trim().length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters long" });
    }

    const resetPasswordToken = hashToken(req.params.token || "");
    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "This password reset link is invalid or has expired.",
      });
    }

    user.password = await bcrypt.hash(password.trim(), 10);
    user.resetPasswordToken = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    return res.json({
      success: true,
      message: "Password reset successful. Please sign in with your new password.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return res.status(500).json({ success: false, message: error.message || "Unable to reset password" });
  }
};

export const getCurrentUser = async (req, res) =>
  res.json({ success: true, user: serializeUser(req.user) });

export const getUsers = async (_req, res) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    const serializedUsers = serializeUsers(users);
    return res.json({ success: true, users: serializedUsers, count: serializedUsers.length });
  } catch (error) {
    console.error("Get users error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error fetching users", users: [] });
  }
};

export const getUserById = async (req, res) => {
  try {
    if (!canManageUserResources(req.user, req.params.id)) {
      return res.status(403).json({ success: false, message: "Not authorized to view this user" });
    }

    const user = await User.findById(req.params.id).lean();
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.json({ success: true, user: serializeUser(user) });
  } catch (error) {
    console.error("Get user error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error fetching user" });
  }
};

export const updateUser = async (req, res) => {
  try {
    if (!canManageUserResources(req.user, req.params.id)) {
      return res.status(403).json({ success: false, message: "Not authorized to update this user" });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const updates = { ...req.body };

    if (updates.password) {
      const requiresPasswordCheck =
        req.user.role !== "admin" || normalizeId(req.user.id) === normalizeId(req.params.id);
      if (requiresPasswordCheck) {
        const isCurrentPasswordValid = await bcrypt.compare(
          req.body.currentPassword || "",
          user.password
        );
        if (!isCurrentPasswordValid) {
          return res.status(400).json({ success: false, message: "Current password is incorrect" });
        }
      }
      user.password = await bcrypt.hash(String(updates.password).trim(), 10);
      user.resetPasswordToken = null;
      user.resetPasswordExpiresAt = null;
    }

    delete updates.password;
    delete updates.currentPassword;

    if (req.user.role !== "admin") {
      delete updates.role;
      delete updates.status;
      delete updates.subscriptionStatus;
      delete updates.subscriptionPlan;
      delete updates.isEmailVerified;
    }

    if (updates.email) {
      updates.email = updates.email.trim().toLowerCase();
      const duplicate = await User.findOne({
        _id: { $ne: toObjectId(req.params.id) },
        email: updates.email,
      }).lean();

      if (duplicate) {
        return res.status(400).json({ success: false, message: "Another user already exists with this email" });
      }

      if (updates.email !== user.email) {
        const { rawToken, hashedToken } = createVerificationToken();
        user.isEmailVerified = false;
        user.emailVerificationToken = hashedToken;
        user.emailVerificationExpiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_MS);
        try {
          await sendVerificationEmail(
            { ...user.toObject(), email: updates.email, name: user.name },
            rawToken
          );
        } catch (emailError) {
          console.error("Verification email on email change error:", emailError);
        }
      }
    }

    if (updates.workspaceSettings) {
      user.workspaceSettings = normalizeWorkspaceSettings({
        ...user.workspaceSettings?.toObject?.(),
        ...updates.workspaceSettings,
      });
      delete updates.workspaceSettings;
    }

    [
      "name", "email", "contact", "address", "organization",
      "role", "status", "subscriptionStatus", "subscriptionPlan",
    ].forEach((field) => {
      if (updates[field] !== undefined) {
        user[field] =
          typeof updates[field] === "string"
            ? updates[field].trim()
            : updates[field];
      }
    });

    await user.save();
    return res.json({ success: true, user: serializeUser(user) });
  } catch (error) {
    console.error("Update user error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error updating user" });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const deletedUser = await User.findByIdAndDelete(req.params.id).lean();
    if (!deletedUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const userId = normalizeId(deletedUser._id);
    const userObjectId = toObjectId(userId);

    await Promise.all([
      Contact.deleteMany({ userId: userObjectId }),
      Campaign.deleteMany({ userId: userObjectId }),
      Schedule.deleteMany({ userId: userObjectId }),
      ContactGroup.deleteMany({ userId: userObjectId }),
      EmailLog.deleteMany({ userId: userObjectId }),
      ContactGroup.updateMany(
        { contacts: userObjectId },
        { $pull: { contacts: userObjectId } }
      ),
      Inquiry.updateMany(
        { "responseHistory.respondedById": userObjectId },
        { $pull: { responseHistory: { respondedById: userObjectId } } }
      ),
    ]);

    return res.json({ success: true, message: "User deleted successfully" });
  } catch (error) {
    console.error("Delete user error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error deleting user" });
  }
};