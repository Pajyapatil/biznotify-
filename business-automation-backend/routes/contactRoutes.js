import express from "express";
import {
  getContacts,
  getContactsByUser,
  getContactById,
  createContact,
  updateContact,
  deleteContact,
  bulkDeleteContacts,
} from "../controllers/contactController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);
router.get("/", getContacts);
router.get("/user/:userId", getContactsByUser);
router.post("/bulk-delete", bulkDeleteContacts);
router.get("/:id", getContactById);
router.post("/", createContact);
router.put("/:id", updateContact);
router.delete("/:id", deleteContact);

export default router;
