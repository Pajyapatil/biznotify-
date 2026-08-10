import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import User from "../models/User.js";
import connectDB from "../config/db.js";
import { DEFAULT_WORKSPACE_SETTINGS } from "../utils/defaultData.js";

dotenv.config();

const createAdminUser = async () => {
  try {
    await connectDB();

    const adminEmail = (process.env.ADMIN_EMAIL || "aditigp2002@gmail.com").trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "admin123";
    const adminName = process.env.ADMIN_NAME || "System Administrator";

    const adminExists = await User.findOne({ role: "admin" });
    if (adminExists) {
      console.log("Admin user already exists:", adminExists.email);
      await mongoose.disconnect();
      process.exit(0);
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    const existingUser = await User.findOne({ email: adminEmail });

    const admin = existingUser
      ? await User.findByIdAndUpdate(
          existingUser._id,
          {
            $set: {
              name: existingUser.name || adminName,
              password: hashedPassword,
              role: "admin",
              status: "active",
              isEmailVerified: true,
              emailVerificationToken: null,
              emailVerificationExpiresAt: null,
              organization: existingUser.organization || "BizNotify System",
              address: existingUser.address || "System Administration",
              contact: existingUser.contact || "+1234567890",
              workspaceSettings: existingUser.workspaceSettings || DEFAULT_WORKSPACE_SETTINGS,
            },
          },
          { new: true }
        )
      : await User.create({
          name: adminName,
          email: adminEmail,
          password: hashedPassword,
          role: "admin",
          organization: "BizNotify System",
          address: "System Administration",
          contact: "+1234567890",
          status: "active",
          isEmailVerified: true,
          workspaceSettings: DEFAULT_WORKSPACE_SETTINGS,
        });

    console.log(existingUser ? "Existing user promoted to admin." : "Admin user created successfully.");
    console.log("   Email:", admin.email);
    console.log("   Password:", adminPassword);
    console.log("   Role:", admin.role);

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Error creating admin:", error.message || error);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
};

createAdminUser();
