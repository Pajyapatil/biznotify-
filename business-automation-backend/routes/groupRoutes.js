import express from "express";
import {
  addContactsToGroup,
  createGroup,
  deleteGroup,
  getGroups,
  removeContactsFromGroup,
  updateGroup,
} from "../controllers/groupController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.route("/").get(getGroups).post(createGroup);
router.route("/:id").put(updateGroup).delete(deleteGroup);
router.post("/:id/contacts", addContactsToGroup);
router.delete("/:id/contacts", removeContactsFromGroup);

export default router;
