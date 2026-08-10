import express from "express";
import {
  getCampaigns,
  getCampaignsByUser,
  getCampaignById,
  createCampaign,
  updateCampaign,
  deleteCampaign,
  duplicateCampaign,
  getCampaignStats,
  scheduleCampaign,
  cancelScheduledCampaign,
  sendCampaignNow,
} from "../controllers/campaignController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// All routes require authentication
router.use(protect);

// Main CRUD routes
router.route("/")
  .get(getCampaigns)
  .post(createCampaign);

router.route("/stats")
  .get(getCampaignStats);

router.route("/user/:userId")
  .get(getCampaignsByUser);

router.route("/:id")
  .get(getCampaignById)
  .put(updateCampaign)
  .delete(deleteCampaign);

router.route("/:id/duplicate")
  .post(duplicateCampaign);

router.route("/:id/schedule")
  .put(scheduleCampaign);

router.route("/:id/cancel-schedule")
  .put(cancelScheduledCampaign);

router.route("/:id/send")
  .post(sendCampaignNow);

export default router;
