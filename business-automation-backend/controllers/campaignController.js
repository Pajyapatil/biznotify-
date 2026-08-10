import Campaign from "../models/Campaign.js";
import { countAudienceContacts, resolveAudienceContacts, resolveAudienceContactIds } from "../services/audienceService.js";
import sendEmail from "../services/emailService.js";
import { buildRegex, canManageUserResources, normalizeIdArray, toObjectId } from "../utils/dbHelpers.js";
import { serializeCampaign, serializeCampaigns } from "../utils/serializers.js";

const sendCampaignByChannel = async (campaign, contacts) => {
  switch (campaign.channel) {
    case "Email":
    case "All": {
      const recipients = contacts.map((contact) => contact.email).filter(Boolean);

      if (!recipients.length) {
        return { sentCount: 0, mode: "no-recipients" };
      }

      const response = await sendEmail(
        recipients,
        campaign.name,
        campaign.message,
        `<p>${campaign.message}</p>`,
        {
          userId: campaign.userId,
          campaignId: campaign.id || campaign._id,
          source: "campaign",
        }
      );

      return {
        sentCount: response?.[0]?.mode === "sendgrid" ? recipients.length : 0,
        mode: response?.[0]?.mode || "sendgrid",
      };
    }
    case "SMS":
    case "WhatsApp":
    default: {
      const recipients = contacts.map((contact) => contact.phone).filter(Boolean);
      return {
        sentCount: recipients.length,
        mode: "simulated",
      };
    }
  }
};

const buildCampaignPayload = async (requestUser, body, existingCampaign = null) => {
  const merged = { ...(existingCampaign || {}), ...(body || {}) };
  const ownerId =
    requestUser.role === "admin" && merged.userId ? merged.userId : existingCampaign?.userId || requestUser.id;
  const targetGroups = normalizeIdArray(merged.targetGroups || existingCampaign?.targetGroups || []);
  const targetContacts = normalizeIdArray(
    merged.targetContacts !== undefined ? merged.targetContacts : existingCampaign?.targetContacts || []
  );
  const targetType = merged.targetType || existingCampaign?.targetType || "all";
  const audienceSize = await countAudienceContacts(ownerId, {
    targetType,
    targetGroups,
    targetContacts,
  });

  return {
    userId: ownerId,
    name: merged.name?.trim() || "",
    message: merged.message?.trim() || "",
    channel: merged.channel || existingCampaign?.channel || "WhatsApp",
    targetType,
    targetGroups,
    targetContacts,
    mediaLink: merged.mediaLink ?? existingCampaign?.mediaLink ?? "",
    mediaType: merged.mediaType ?? existingCampaign?.mediaType ?? "none",
    audienceSize,
    status: merged.status || existingCampaign?.status || "draft",
    scheduledFor: merged.scheduledFor ? new Date(merged.scheduledFor) : existingCampaign?.scheduledFor || null,
    sentAt: merged.sentAt ? new Date(merged.sentAt) : existingCampaign?.sentAt || null,
  };
};

export const getCampaigns = async (req, res) => {
  try {
    const ownerId = req.user.role === "admin" && req.query.userId ? req.query.userId : req.user.id;
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 50);
    const query = { userId: toObjectId(ownerId) };

    if (req.query.status) {
      query.status = req.query.status;
    }

    if (req.query.channel) {
      query.channel = req.query.channel;
    }

    if (req.query.search?.trim()) {
      query.name = buildRegex(req.query.search.trim());
    }

    const [campaigns, total] = await Promise.all([
      Campaign.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Campaign.countDocuments(query),
    ]);

    return res.json({
      success: true,
      data: serializeCampaigns(campaigns),
      campaigns: serializeCampaigns(campaigns),
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error("Get campaigns error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const getCampaignsByUser = async (req, res) => {
  if (!canManageUserResources(req.user, req.params.userId)) {
    return res.status(403).json({ success: false, message: "Not authorized" });
  }

  req.query.userId = req.params.userId;
  return getCampaigns(req, res);
};

export const getCampaignById = async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id).lean();

    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found" });
    }

    if (!canManageUserResources(req.user, campaign.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    return res.json({ success: true, data: serializeCampaign(campaign) });
  } catch (error) {
    console.error("Get campaign error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const createCampaign = async (req, res) => {
  try {
    const campaignPayload = await buildCampaignPayload(req.user, req.body);

    if (!campaignPayload.name || !campaignPayload.message) {
      return res.status(400).json({ success: false, message: "Name and message are required" });
    }

    if (!canManageUserResources(req.user, campaignPayload.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    const campaign = await Campaign.create(campaignPayload);

    return res.status(201).json({ success: true, data: serializeCampaign(campaign) });
  } catch (error) {
    console.error("Create campaign error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const updateCampaign = async (req, res) => {
  try {
    const existing = await Campaign.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Campaign not found" });
    }

    if (!canManageUserResources(req.user, existing.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    if (existing.status === "sent") {
      return res.status(400).json({ success: false, message: "Cannot edit a sent campaign" });
    }

    const updatedValues = await buildCampaignPayload(req.user, req.body, existing.toObject());
    Object.assign(existing, updatedValues);
    await existing.save();

    return res.json({ success: true, data: serializeCampaign(existing) });
  } catch (error) {
    console.error("Update campaign error:", error);
    return res.status(400).json({ success: false, message: error.message || "Server error" });
  }
};

export const deleteCampaign = async (req, res) => {
  try {
    const existing = await Campaign.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ success: false, message: "Campaign not found" });
    }

    if (!canManageUserResources(req.user, existing.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    await Campaign.findByIdAndDelete(req.params.id);
    return res.json({ success: true, message: "Campaign deleted successfully" });
  } catch (error) {
    console.error("Delete campaign error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const duplicateCampaign = async (req, res) => {
  try {
    const existing = await Campaign.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ success: false, message: "Campaign not found" });
    }

    if (!canManageUserResources(req.user, existing.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    const copy = await Campaign.create({
      userId: existing.userId,
      name: `${existing.name} (Copy)`,
      message: existing.message,
      channel: existing.channel,
      targetType: existing.targetType,
      targetGroups: existing.targetGroups || [],
      targetContacts: existing.targetContacts || [],
      mediaLink: existing.mediaLink || "",
      mediaType: existing.mediaType || "none",
      audienceSize: existing.audienceSize || 0,
      status: "draft",
      scheduledFor: null,
      sentAt: null,
    });

    return res.status(201).json({ success: true, data: serializeCampaign(copy) });
  } catch (error) {
    console.error("Duplicate campaign error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const getCampaignStats = async (req, res) => {
  try {
    const userCampaigns = await Campaign.find({ userId: toObjectId(req.user.id) }).lean();
    const byChannel = Object.entries(
      userCampaigns.reduce((accumulator, campaign) => {
        accumulator[campaign.channel] = (accumulator[campaign.channel] || 0) + 1;
        return accumulator;
      }, {})
    ).map(([channel, count]) => ({ _id: channel, count }));

    const recent = userCampaigns
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5);

    return res.json({
      success: true,
      data: {
        total: userCampaigns.length,
        draft: userCampaigns.filter((campaign) => campaign.status === "draft").length,
        scheduled: userCampaigns.filter((campaign) => campaign.status === "scheduled").length,
        sent: userCampaigns.filter((campaign) => campaign.status === "sent").length,
        byChannel,
        recent: serializeCampaigns(recent),
        totalAudienceReached: userCampaigns
          .filter((campaign) => campaign.status === "sent")
          .reduce((sum, campaign) => sum + (campaign.audienceSize || 0), 0),
      },
    });
  } catch (error) {
    console.error("Get campaign stats error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const scheduleCampaign = async (req, res) => {
  try {
    const { scheduledFor } = req.body;
    if (!scheduledFor) {
      return res.status(400).json({ success: false, message: "Schedule date is required" });
    }

    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found" });
    }

    if (!canManageUserResources(req.user, campaign.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    campaign.status = "scheduled";
    campaign.scheduledFor = new Date(scheduledFor);
    await campaign.save();

    return res.json({ success: true, data: serializeCampaign(campaign) });
  } catch (error) {
    console.error("Schedule campaign error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const cancelScheduledCampaign = async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);
    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found" });
    }

    if (!canManageUserResources(req.user, campaign.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    campaign.status = "draft";
    campaign.scheduledFor = null;
    await campaign.save();

    return res.json({ success: true, data: serializeCampaign(campaign) });
  } catch (error) {
    console.error("Cancel schedule error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};

export const sendCampaignNow = async (req, res) => {
  try {
    const campaign = await Campaign.findById(req.params.id);

    if (!campaign) {
      return res.status(404).json({ success: false, message: "Campaign not found" });
    }

    if (!canManageUserResources(req.user, campaign.userId)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    const contacts = await resolveAudienceContacts(campaign.userId, campaign.toObject());
    const { sentCount, mode } = await sendCampaignByChannel(campaign, contacts);
    campaign.audienceSize = contacts.length;
    campaign.sentAt = new Date();
    campaign.status = sentCount > 0 ? "sent" : "failed";
    await campaign.save();

    return res.json({
      success: true,
      data: serializeCampaign(campaign),
      delivery: {
        sentCount,
        mode,
      },
    });
  } catch (error) {
    console.error("Send campaign error:", error);
    return res.status(500).json({ success: false, message: error.message || "Server error" });
  }
};
