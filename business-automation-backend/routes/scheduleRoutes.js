// backend/routes/scheduleRoutes.js
import express from "express";
import {
  getSchedules,
  getSchedulesByUser,
  createSchedule,
  updateSchedule,
  deleteSchedule,
} from "../controllers/scheduleController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
router.use(protect);
router.route("/").get(getSchedules).post(createSchedule);
router.get("/user/:userId", getSchedulesByUser);
router.route("/:id").put(updateSchedule).delete(deleteSchedule);

export default router;
