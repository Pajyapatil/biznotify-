import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import campaignRoutes from "./routes/campaignRoutes.js";
import emailRoutes from "./routes/emailRoutes.js";
import scheduleRoutes from "./routes/scheduleRoutes.js";
import inquiryRoutes from "./routes/inquiryRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import groupRoutes from "./routes/groupRoutes.js";
import replyRoutes from "./routes/replyRoutes.js";
import { startScheduler } from "./services/schedulerService.js";
import { seedDefaultData } from "./services/bootstrapService.js";

const app = express();

app.use(cors());

// NOTE: express.json() and express.urlencoded() apply to all routes EXCEPT
// /api/replies/inbound-email which uses multer (applied inline in replyRoutes).
// Multer and express body parsers do not conflict because multer only runs
// on the specific route where it is used.
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.use("/api/auth", authRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/campaigns", campaignRoutes);
app.use("/api/email", emailRoutes);
app.use("/api/schedules", scheduleRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/replies", replyRoutes);

app.get("/", (_req, res) => {
  res.send("BizNotify API running...");
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    await seedDefaultData();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      startScheduler();
    });
  } catch (error) {
    console.error("Unable to start server:", error.message);
    process.exit(1);
  }
};

startServer();