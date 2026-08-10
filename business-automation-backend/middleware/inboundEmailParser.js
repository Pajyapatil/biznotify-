/**
 * inboundEmailParser.middleware.js
 * middleware/inboundEmailParser.js
 *
 * SendGrid Inbound Parse sends multipart/form-data.
 * Express's built-in body-parser does NOT handle multipart.
 * This middleware uses multer (no disk storage) to parse the fields
 * so req.body contains from, to, subject, text, headers, envelope, etc.
 *
 * Install once:
 *   npm install multer
 *
 * Usage in replyRoutes.js — replace the raw router.post with:
 *
 *   import parseInboundEmail from "../middleware/inboundEmailParser.js";
 *
 *   router.post("/inbound-email", parseInboundEmail, async (req, res) => {
 *     // req.body.from, req.body.text, req.body.to etc. are now available
 *     ...
 *   });
 */

import multer from "multer";

// Memory storage — we only need the text fields, not actual file attachments
const upload = multer({ storage: multer.memoryStorage() });

// .any() accepts all fields including attachments (stored in memory as Buffers)
// Use .fields([]) if you want to explicitly whitelist fields only
const parseInboundEmail = upload.any();

export default parseInboundEmail;