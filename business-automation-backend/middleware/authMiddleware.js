import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { serializeUser } from "../utils/serializers.js";

export const protect = async (req, res, next) => {
  if (!req.headers.authorization?.startsWith("Bearer")) {
    return res.status(401).json({ success: false, message: "No token provided" });
  }

  try {
    const token = req.headers.authorization.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secret123");
    const matchedUser = await User.findById(decoded.id).lean();

    if (!matchedUser) {
      return res.status(401).json({ success: false, message: "User not found" });
    }

    req.user = serializeUser(matchedUser);
    return next();
  } catch (_error) {
    return res.status(401).json({ success: false, message: "Token expired or invalid" });
  }
};

export const adminOnly = (req, res, next) => {
  if (req.user?.role === "admin") {
    return next();
  }

  return res.status(403).json({ success: false, message: "Admin access required" });
};
