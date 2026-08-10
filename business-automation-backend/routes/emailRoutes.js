// import emailRoutes from "./routes/emailRoutes.js";
// const express = require("express");

// const router = express.Router();
// const { sendMailController } = require("../controllers/emailController");

// router.post("/send-email", sendMailController);

// module.exports = router;
// export const emailRoutes = router;
// export default router;


// import express from "express";
// const router = express.Router();

// router.post("/", (req, res) => {
//   res.send("Email route working");
// });

// export default router;

import express from "express";
import { sendMailController } from "../controllers/emailController.js";

const router = express.Router();

router.post("/", sendMailController);

export default router;