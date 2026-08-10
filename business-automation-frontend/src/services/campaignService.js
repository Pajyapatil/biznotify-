import api from "./api";

export const campaignService = {
  // Get all campaigns with filters
  getCampaigns: async (params = {}) => {
    const { data } = await api.get("/api/campaigns", { params });
    return data;
  },

  // Get single campaign
  getCampaignById: async (id) => {
    const { data } = await api.get(`/api/campaigns/${id}`);
    return data;
  },

  // Create new campaign
  createCampaign: async (campaignData) => {
    const { data } = await api.post("/api/campaigns", campaignData);
    return data;
  },

  // Update campaign
  updateCampaign: async (id, campaignData) => {
    const { data } = await api.put(`/api/campaigns/${id}`, campaignData);
    return data;
  },

  // Delete campaign
  deleteCampaign: async (id) => {
    const { data } = await api.delete(`/api/campaigns/${id}`);
    return data;
  },

  // Duplicate campaign
  duplicateCampaign: async (id) => {
    const { data } = await api.post(`/api/campaigns/${id}/duplicate`);
    return data;
  },

  // Get campaign statistics
  getCampaignStats: async () => {
    const { data } = await api.get("/api/campaigns/stats");
    return data;
  },

  // Schedule campaign
  scheduleCampaign: async (id, scheduledFor) => {
    const { data } = await api.put(`/api/campaigns/${id}/schedule`, { scheduledFor });
    return data;
  },

  // Cancel scheduled campaign
  cancelScheduledCampaign: async (id) => {
    const { data } = await api.put(`/api/campaigns/${id}/cancel-schedule`);
    return data;
  },
};