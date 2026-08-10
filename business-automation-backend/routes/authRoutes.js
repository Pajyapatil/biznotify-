import express from "express";
import {
  registerUser,
  loginUser,
  forgotPassword,
  validateResetPasswordToken,
  resetPassword,
  getCurrentUser,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  checkEmailToken,   // GET  — read-only, safe for Gmail scanner
  verifyEmail,       // POST — mutating, only fired by user button click
  resendVerificationEmail,
} from "../controllers/authController.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public routes
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/forgot-password", forgotPassword);
router.get("/reset-password/:token", validateResetPasswordToken);
router.post("/reset-password/:token", resetPassword);

// Email verification routes (public)
// GET  → read-only token check (safe for Gmail link pre-fetch)
// POST → actually marks email as verified (only the user's button click reaches this)
router.get("/verify-email/:token", checkEmailToken);
router.post("/verify-email/:token", verifyEmail);
router.post("/resend-verification", resendVerificationEmail);

// Protected routes (require authentication)
router.get("/me", protect, getCurrentUser);
router.get("/users", protect, adminOnly, getUsers);
router.get("/users/:id", protect, getUserById);
router.put("/users/:id", protect, updateUser);
router.delete("/users/:id", protect, adminOnly, deleteUser);

export default router;