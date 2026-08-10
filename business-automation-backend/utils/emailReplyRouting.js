/**
 * utils/emailReplyRouting.js
 *
 * All email routing helpers used across:
 *   - emailService.js      → buildReplyToAddress
 *   - inquiryRoutes.js     → extractMessageId, extractPrimaryEmailAddress,
 *                            extractReplyContextFromAddresses, extractSenderDetails,
 *                            parseInboundEnvelope, splitNameParts, stripQuotedReply
 *   - replyRoutes.js       → parseReplyToAddress, extractHeader, tryParseEnvelope
 */

import mongoose from "mongoose";

const INBOUND_DOMAIN = (process.env.INBOUND_DOMAIN || "").trim();

// ─────────────────────────────────────────────────────────────────────────────
// buildReplyToAddress
// Builds the Reply-To header value for outbound campaign emails.
// Encodes userId + campaignId/scheduleId so inbound replies can be routed.
//
// Output format: reply+<userId>+<itemId>@<INBOUND_DOMAIN>
// Returns "" when INBOUND_DOMAIN is not configured (safe no-op).
// ─────────────────────────────────────────────────────────────────────────────
export const buildReplyToAddress = (metadata = {}) => {
  if (!INBOUND_DOMAIN) return "";

  const userId = metadata.userId ? String(metadata.userId).trim() : "";
  const itemId =
    (metadata.campaignId ? String(metadata.campaignId).trim() : "") ||
    (metadata.scheduleId ? String(metadata.scheduleId).trim() : "");

  const validId = (v) => v && mongoose.Types.ObjectId.isValid(v);
  if (!validId(userId) || !validId(itemId)) return "";

  return `reply+${userId}+${itemId}@${INBOUND_DOMAIN}`;
};

// ─────────────────────────────────────────────────────────────────────────────
// parseReplyToAddress
// Decodes a reply+userId+itemId@domain address back into its parts.
// Used by replyRoutes.js inbound webhook.
//
// Input:  "Name <reply+507f...+614c...@mail.example.com>"
// Output: { userId: "507f...", itemId: "614c..." } | null
// ─────────────────────────────────────────────────────────────────────────────
export const parseReplyToAddress = (address = "") => {
  if (!address) return null;
  const angleMatch = address.match(/<(.+?)>/);
  const email = angleMatch ? angleMatch[1] : address;
  const match = email.match(/reply\+([a-f0-9]{24})\+([a-f0-9]{24})@/i);
  if (!match) return null;
  return { userId: match[1], itemId: match[2] };
};

// ─────────────────────────────────────────────────────────────────────────────
// extractReplyContextFromAddresses
// Scans an array of recipient address strings for a reply+userId+itemId address.
// Returns a context object or null if none found.
//
// Used by inquiryRoutes.js /inbound-email handler.
//
// Output: { userId, campaignId, scheduleId, address } | null
// ─────────────────────────────────────────────────────────────────────────────
export const extractReplyContextFromAddresses = (addresses = []) => {
  for (const raw of addresses) {
    if (!raw) continue;
    // Handle comma-separated lists
    const parts = String(raw).split(",");
    for (const part of parts) {
      const trimmed = part.trim();
      // Extract email from "Name <email>" format
      const angleMatch = trimmed.match(/<(.+?)>/);
      const email = angleMatch ? angleMatch[1].trim() : trimmed;

      // Match reply+<userId>+<itemId>@domain
      const match = email.match(/reply\+([a-f0-9]{24})\+([a-f0-9]{24})@(.+)/i);
      if (!match) continue;

      const userId     = match[1];
      const itemId     = match[2];

      // Determine if itemId is a campaignId or scheduleId
      // (inquiryRoutes resolves this via DB lookup — we just pass itemId as both
      //  and let the route decide which exists)
      return {
        userId,
        campaignId:  itemId,   // route will verify via DB; null if not a campaign
        scheduleId:  itemId,   // route will verify via DB; null if not a schedule
        address:     email,
      };
    }
  }
  return null;
};

// ─────────────────────────────────────────────────────────────────────────────
// extractSenderDetails
// Parses a From / Sender header into { name, email }.
//
// Input:  "John Doe <john@example.com>"
// Output: { name: "John Doe", email: "john@example.com" }
// ─────────────────────────────────────────────────────────────────────────────
export const extractSenderDetails = (raw = "") => {
  if (!raw) return { name: "", email: "" };
  const str = String(raw).trim();

  const angleMatch = str.match(/<(.+?)>/);
  const email = angleMatch
    ? angleMatch[1].trim().toLowerCase()
    : str.toLowerCase();

  const nameMatch = str.match(/^(.+?)\s*</);
  const name = nameMatch ? nameMatch[1].trim() : email;

  return { name, email };
};

// ─────────────────────────────────────────────────────────────────────────────
// parseInboundEnvelope
// Safely parses SendGrid's JSON envelope string and returns the "to" addresses
// as a flat array of strings.
//
// SendGrid sends: envelope = '{"from":"a@b.com","to":["reply+...@domain"]}'
// ─────────────────────────────────────────────────────────────────────────────
export const parseInboundEnvelope = (envelope = "") => {
  try {
    const obj = typeof envelope === "string" ? JSON.parse(envelope) : (envelope || {});
    const to = obj?.to || [];
    return Array.isArray(to) ? to : [to];
  } catch {
    return [];
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// splitNameParts
// Splits a full name string into { firstName, lastName }.
//
// Input:  "John Michael Doe"
// Output: { firstName: "John", lastName: "Michael Doe" }
// ─────────────────────────────────────────────────────────────────────────────
export const splitNameParts = (fullName = "") => {
  const parts = String(fullName).trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return { firstName: "", lastName: "" };
  const firstName = parts[0];
  const lastName  = parts.slice(1).join(" ");
  return { firstName, lastName };
};

// ─────────────────────────────────────────────────────────────────────────────
// stripQuotedReply
// Removes the quoted "On <date> ... wrote:" sections from an email reply body
// so only the new message content is stored.
//
// Works on plain text. HTML is stripped to text first (basic).
// ─────────────────────────────────────────────────────────────────────────────
export const stripQuotedReply = (body = "", subject = "") => {
  if (!body) return "";

  // Strip basic HTML tags if the body looks like HTML
  let text = String(body);
  if (/<[a-z][\s\S]*>/i.test(text)) {
    text = text
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"');
  }

  // Common quoted-reply patterns to remove:
  // "On Mon, Jan 1 2024 at 10:00 AM, Name <email> wrote:"
  // "---- Original Message ----"
  // "> quoted line"
  const patterns = [
    /^On .+wrote:\s*$/gim,
    /^-{3,}\s*(Original Message|Forwarded Message)\s*-{3,}.*$/gim,
    /^>+.*/gim,
    /^_{3,}.*$/gim,          // ___ lines used by some clients
    /^From:\s+.+$/gim,       // forwarded email headers
    /^Sent:\s+.+$/gim,
    /^To:\s+.+$/gim,
    /^Subject:\s+.+$/gim,
  ];

  let stripped = text;
  for (const pattern of patterns) {
    stripped = stripped.replace(pattern, "");
  }

  // Collapse excessive blank lines
  stripped = stripped.replace(/\n{3,}/g, "\n\n").trim();

  // If stripping removed everything meaningful, return the original text
  return stripped.length > 10 ? stripped : text.trim();
};

// ─────────────────────────────────────────────────────────────────────────────
// extractMessageId
// Strips angle brackets from a Message-ID header value.
//
// Input:  "<CABcDeFgHiJ@mail.gmail.com>"
// Output: "CABcDeFgHiJ@mail.gmail.com"
// ─────────────────────────────────────────────────────────────────────────────
export const extractMessageId = (raw = "") => {
  if (!raw) return "";
  // raw may be a full headers string — find the Message-ID line
  const lineMatch = String(raw).match(/^Message-ID:\s*(.+)$/im);
  const value = lineMatch ? lineMatch[1].trim() : String(raw).trim();
  const angleMatch = value.match(/<(.+?)>/);
  return angleMatch ? angleMatch[1].trim() : value;
};

// ─────────────────────────────────────────────────────────────────────────────
// extractPrimaryEmailAddress
// Returns the first bare email address from a raw header / field value.
//
// Input:  "John Doe <john@example.com>, Jane <jane@example.com>"
// Output: "john@example.com"
// ─────────────────────────────────────────────────────────────────────────────
export const extractPrimaryEmailAddress = (raw = "") => {
  if (!raw) return "";
  const first = String(raw).split(",")[0].trim();
  const match = first.match(/<(.+?)>/);
  return match ? match[1].trim().toLowerCase() : first.toLowerCase();
};

// ─────────────────────────────────────────────────────────────────────────────
// extractAllEmailAddresses
// Returns ALL bare email addresses from a comma-separated value.
//
// Input:  "John <john@a.com>, Jane <jane@b.com>"
// Output: ["john@a.com", "jane@b.com"]
// ─────────────────────────────────────────────────────────────────────────────
export const extractAllEmailAddresses = (raw = "") => {
  if (!raw) return [];
  return String(raw)
    .split(",")
    .map((part) => {
      const match = part.trim().match(/<(.+?)>/);
      return match ? match[1].trim().toLowerCase() : part.trim().toLowerCase();
    })
    .filter(Boolean);
};

// ─────────────────────────────────────────────────────────────────────────────
// extractHeader
// Pulls a specific header value from a raw multi-line headers string.
// SendGrid passes all headers as one big string in req.body.headers.
//
// Input:  "From: foo@bar.com\nMessage-ID: <abc>\n...", "Message-ID"
// Output: "<abc>"
// ─────────────────────────────────────────────────────────────────────────────
export const extractHeader = (headersRaw = "", name = "") => {
  if (!headersRaw || !name) return "";
  const regex = new RegExp(`^${name}:\\s*(.+)`, "im");
  const match = String(headersRaw).match(regex);
  return match ? match[1].trim() : "";
};

// ─────────────────────────────────────────────────────────────────────────────
// tryParseEnvelope  (alias of parseInboundEnvelope for replyRoutes.js)
// ─────────────────────────────────────────────────────────────────────────────
export const tryParseEnvelope = (envelope = "", key = "") => {
  try {
    const obj = typeof envelope === "string" ? JSON.parse(envelope) : (envelope || {});
    return obj?.[key] || "";
  } catch {
    return "";
  }
};