/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useEffectEvent, useState } from "react";
import { API_BASE, buildApiUrl } from "../utils/api";

const AppContext = createContext();

const DEFAULT_SETTINGS = {
  platformName: "BizNotify",
  supportEmail: "support@biznotify.com",
  timezone: "Asia/Calcutta",
  defaultChannel: "WhatsApp",
  quietHours: "22:00-08:00",
};

const GENERAL_GROUP = { id: "general", name: "General", contacts: [] };

const parseStoredJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const unwrapRecord = (value) => {
  if (!value || typeof value !== "object") return value;
  if (!value._doc || typeof value._doc !== "object") return value;
  const { _doc, ...rest } = value;
  return { ...rest, ..._doc };
};

const normalizeId = (value) => {
  if (value === undefined || value === null || value === "") return "";
  const source = unwrapRecord(value);
  const candidate = source?.id ?? source?._id ?? source;
  if (candidate === undefined || candidate === null || candidate === "") return "";
  if (typeof candidate?.toString === "function") return candidate.toString();
  return String(candidate);
};

const dedupe = (items) => [...new Set(items.filter(Boolean))];

const normalizeRecord = (value) => {
  if (!value) return null;
  const source = unwrapRecord(value);
  const normalized = { ...source, id: normalizeId(source), _id: normalizeId(source) };
  if (source.userId !== undefined) normalized.userId = normalizeId(source.userId);
  if (Array.isArray(source.targetGroups))
    normalized.targetGroups = dedupe(source.targetGroups.map(normalizeId));
  if (Array.isArray(source.targetContacts))
    normalized.targetContacts = dedupe(source.targetContacts.map(normalizeId));
  if (Array.isArray(source.contacts))
    normalized.contacts = dedupe(source.contacts.map(normalizeId));
  if (Array.isArray(source.responseHistory)) {
    normalized.responseHistory = source.responseHistory.map((entry) => ({
      ...entry,
      respondedById: normalizeId(entry.respondedById),
    }));
  }
  return normalized;
};

const normalizeList = (items = []) =>
  items.map((item) => normalizeRecord(item)).filter(Boolean);
const normalizeGroup = (group) => normalizeRecord(group);

const ensureGeneralGroup = (groups = []) => {
  const next = Array.isArray(groups) ? groups : [];
  if (next.some((g) => g.id === GENERAL_GROUP.id)) return next;
  return [GENERAL_GROUP, ...next];
};

const reconcileGroups = (groups, contacts) => {
  const contactIds = new Set((contacts || []).map((c) => normalizeId(c)));
  return ensureGeneralGroup(groups).map((group) => ({
    ...group,
    id: normalizeId(group),
    contacts: dedupe((group.contacts || []).filter((id) => contactIds.has(id))),
  }));
};

// ── hasActiveSubscription ─────────────────────────────────────────────────────
// Single source of truth used by:
//   • SubscriptionRoute  (App.jsx)   — redirect guard
//   • DashboardLayout                — lock icons
//   • SubscriptionUser               — button states
//
// Rules:
//   admin           → always true (never gated)
//   status !== "active" → false  (covers "inactive" and "expired")
//   planEndDate passed  → false  (treat as expired even if status not yet updated)
//   otherwise           → true
export const hasActiveSubscription = (user) => {
  if (!user) return false;
  if (user.role === "admin") return true;

  const status = user.subscriptionStatus || "";
  if (status !== "active") return false;

  // Must also have a real planId — not null / empty
  const planId = user.subscriptionPlan || "";
  if (!planId) return false;

  // Check expiry
  const endDate = user.subscriptionDetails?.planEndDate
    ? new Date(user.subscriptionDetails.planEndDate)
    : null;
  if (endDate && !isNaN(endDate.getTime()) && endDate < new Date()) return false;

  return true;
};

export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(() =>
    normalizeRecord(parseStoredJson("user", null))
  );
  const [token, setToken] = useState(
    () => localStorage.getItem("token") || ""
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(
    Boolean(localStorage.getItem("token"))
  );

  const [contacts, setContacts] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [users, setUsers] = useState([]);
  const [organisations, setOrganisations] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [subscriptionPlans, setSubscriptionPlans] = useState([]);
  const [currentPlan, setCurrentPlan] = useState(null);
  const [inquiries, setInquiries] = useState([]);
  const [campaignReplies, setCampaignReplies] = useState([]);
  const [emailLog, setEmailLog] = useState([]);
  const [themeMode, setThemeMode] = useState(
    () => localStorage.getItem("theme") || "light"
  );
  const [contactGroups, setContactGroups] = useState(() =>
    ensureGeneralGroup([GENERAL_GROUP])
  );

  const isAdmin = user?.role === "admin";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", themeMode);
    localStorage.setItem("theme", themeMode);
  }, [themeMode]);

  useEffect(() => {
    setContactGroups((current) => reconcileGroups(current, contacts));
  }, [contacts]);

  const clearSession = () => {
    setUser(null);
    setToken("");
    setIsAuthenticated(false);
    setContacts([]);
    setCampaigns([]);
    setSchedules([]);
    setUsers([]);
    setOrganisations([]);
    setCurrentPlan(null);
    setInquiries([]);
    setCampaignReplies([]);
    setEmailLog([]);
    setSettings(DEFAULT_SETTINGS);
    setContactGroups(ensureGeneralGroup([GENERAL_GROUP]));
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  };

  const apiFetch = async (path, options = {}) => {
    const currentToken = localStorage.getItem("token") || token;
    const headers = {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
      ...(options.headers || {}),
    };
    const response = await fetch(buildApiUrl(path), { ...options, headers });
    if (response.status === 401 && currentToken) clearSession();
    return response;
  };

  const refreshCurrentUser = async () => {
    const response = await apiFetch("/api/auth/me");
    const result = await response.json();
    if (!response.ok || !result.success)
      throw new Error(result.message || "Unable to load session");
    const nextUser = normalizeRecord(result.user);
    setUser(nextUser);
    setSettings({ ...DEFAULT_SETTINGS, ...(nextUser.workspaceSettings || {}) });
    localStorage.setItem("user", JSON.stringify(nextUser));
    return nextUser;
  };

  const refreshUsers = async (activeUser = user) => {
    if (activeUser?.role !== "admin") { setUsers([]); return []; }
    const response = await apiFetch("/api/auth/users");
    const result = await response.json();
    const nextUsers = normalizeList(result.users || []);
    setUsers(nextUsers);
    setOrganisations(
      nextUsers.map((entry) => ({
        id: entry.id,
        name: entry.organization || entry.name,
        code: (entry.organization || entry.name || "ORG").slice(0, 4).toUpperCase(),
        // FIX: don't fall back to "basic" — show the real value or null
        plan: entry.subscriptionPlan || null,
      }))
    );
    return nextUsers;
  };

  const refreshContacts = async () => {
    const response = await apiFetch("/api/contacts");
    const result = await response.json();
    const nextContacts = normalizeList(result.contacts || []);
    setContacts(nextContacts);
    return nextContacts;
  };

  const refreshCampaigns = async () => {
    const response = await apiFetch("/api/campaigns");
    const result = await response.json();
    const nextCampaigns = normalizeList(result.data || result.campaigns || []);
    setCampaigns(nextCampaigns);
    return nextCampaigns;
  };

  const refreshSchedules = async () => {
    const response = await apiFetch("/api/schedules");
    const result = await response.json();
    const nextSchedules = normalizeList(result.schedules || []);
    setSchedules(nextSchedules);
    return nextSchedules;
  };

  const refreshSubscriptionPlans = async () => {
    const response = await apiFetch("/api/subscription/plans", { headers: {} });
    const result = await response.json();
    const nextPlans = normalizeList(result.plans || []);
    setSubscriptionPlans(nextPlans);
    return nextPlans;
  };

  const refreshCurrentPlan = async (activeUser = user) => {
    if (!activeUser?.id) { setCurrentPlan(null); return null; }

    const response = await apiFetch(
      `/api/subscription/user-plan/${activeUser.id}`
    );
    const result = await response.json();

    if (!response.ok || !result.success) { setCurrentPlan(null); return null; }

    // FIX: do NOT fall back to "basic" — if result.plan is null/empty the user
    // has no plan yet; keep it null so SubscriptionUser renders "Get Started".
    const planId = result.plan || result.user?.subscriptionPlan || null;

    setCurrentPlan({
      id: planId,                                       // null when no plan
      user: normalizeRecord(result.user),
      planDetails: normalizeRecord(result.planDetails),
      subscriptionDetails:
        result.subscriptionDetails ||
        result.user?.subscriptionDetails ||
        null,
    });

    return result;
  };

  const refreshContactGroups = async (activeUser = user) => {
    if (!activeUser?.id) {
      setContactGroups(ensureGeneralGroup([GENERAL_GROUP]));
      return [];
    }
    const response = await apiFetch("/api/groups");
    const result = await response.json();
    const nextGroups = ensureGeneralGroup(
      (result.groups || []).map(normalizeGroup)
    );
    setContactGroups(nextGroups);
    return nextGroups;
  };

  const refreshInquiries = async (activeUser = user) => {
    if (!activeUser?.id) { setInquiries([]); return []; }
    const response = await apiFetch("/api/inquiries");
    const result = await response.json();
    const nextInquiries = normalizeList(result.inquiries || []);
    setInquiries(nextInquiries);
    return nextInquiries;
  };

  const refreshCampaignReplies = async (activeUser = user) => {
    if (!activeUser?.id) { setCampaignReplies([]); return []; }
    const response = await apiFetch("/api/replies");
    const result = await response.json();
    const nextReplies = normalizeList(result.replies || []);
    setCampaignReplies(nextReplies);
    return nextReplies;
  };

  const refreshEmailLog = async () => {
    const response = await apiFetch("/api/inquiries/email-log");
    const result = await response.json();
    const nextLog = normalizeList(result.emailLog || []);
    setEmailLog(nextLog);
    return nextLog;
  };

  const runRefreshTask = async (label, task) => {
    try { return await task(); }
    catch (error) { console.error(`Unable to ${label}:`, error); return null; }
  };

  const loadAuthedData = useEffectEvent(async (activeUser = user) => {
    if (!activeUser?.id) return;
    await Promise.all([
      runRefreshTask("load contacts",            () => refreshContacts()),
      runRefreshTask("load contact groups",      () => refreshContactGroups(activeUser)),
      runRefreshTask("load campaigns",           () => refreshCampaigns()),
      runRefreshTask("load schedules",           () => refreshSchedules()),
      runRefreshTask("load subscription plans",  () => refreshSubscriptionPlans()),
      runRefreshTask("load current subscription",() => refreshCurrentPlan(activeUser)),
      runRefreshTask("load email log",           () => refreshEmailLog()),
      runRefreshTask("load users",               () => refreshUsers(activeUser)),
      runRefreshTask("load inquiries",           () => refreshInquiries(activeUser)),
      runRefreshTask("load campaign replies",    () => refreshCampaignReplies(activeUser)),
    ]);
  });

  const bootstrapSession = useEffectEvent(async () => {
    if (!token) {
      try { await refreshSubscriptionPlans(); }
      catch (error) { console.error("Unable to load subscription plans:", error); }
      finally { setIsLoading(false); }
      return;
    }
    try {
      const nextUser = await refreshCurrentUser();
      await loadAuthedData(nextUser);
      setIsAuthenticated(true);
    } catch (error) {
      console.error("Session bootstrap failed:", error);
      clearSession();
      try { await refreshSubscriptionPlans(); }
      catch (planError) { console.error("Unable to load subscription plans:", planError); }
    } finally {
      setIsLoading(false);
    }
  });

  useEffect(() => { void bootstrapSession(); }, [token]);

  useEffect(() => {
    if (isLoading || !token || !user?.id) return;
    void loadAuthedData(user);
  }, [isLoading, token, user]);

  const login = (userData, authToken) => {
    const nextUser = normalizeRecord(userData);
    setUser(nextUser);
    setToken(authToken);
    setIsAuthenticated(true);
    setSettings({ ...DEFAULT_SETTINGS, ...(nextUser.workspaceSettings || {}) });
    localStorage.setItem("user", JSON.stringify(nextUser));
    localStorage.setItem("token", authToken);
    return nextUser;
  };

  const logout = () => { clearSession(); };

  const expandGroupContacts = (selectedGroupIds = []) =>
    dedupe(
      contactGroups
        .filter((g) => selectedGroupIds.includes(g.id))
        .flatMap((g) => g.contacts || [])
    );

  const buildAudiencePayload = (data) => {
    const targetType = data.targetType || "all";
    if (targetType === "groups") {
      return {
        targetType: "contacts",
        targetGroups: data.targetGroups || [],
        targetContacts: expandGroupContacts(data.targetGroups || []),
      };
    }
    if (targetType === "allGroups") {
      return {
        targetType: "allContacts",
        targetGroups: contactGroups
          .filter((g) => g.id !== GENERAL_GROUP.id)
          .map((g) => g.id),
        targetContacts: [],
      };
    }
    return {
      targetType,
      targetGroups: data.targetGroups || [],
      targetContacts: data.targetContacts || [],
    };
  };

  const saveCampaign = async (campaignData, editingId = null) => {
    const audience = buildAudiencePayload(campaignData);
    const payload = {
      userId: campaignData.userId || user?.id,
      name: campaignData.name?.trim(),
      message: campaignData.message?.trim(),
      channel: campaignData.channel || settings.defaultChannel || "WhatsApp",
      mediaLink: campaignData.mediaLink || "",
      mediaType: campaignData.mediaType || "none",
      audienceSize: campaignData.audienceSize || 0,
      ...audience,
    };
    const response = await apiFetch(
      editingId ? `/api/campaigns/${editingId}` : "/api/campaigns",
      { method: editingId ? "PUT" : "POST", body: JSON.stringify(payload) }
    );
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to save campaign" };
    const savedCampaign = result.data;
    if (campaignData.sendNow) {
      const sent = await apiFetch(
        `/api/campaigns/${savedCampaign.id || savedCampaign._id}/send`,
        { method: "POST" }
      );
      const sendResult = await sent.json();
      if (!sent.ok || !sendResult.success) {
        await refreshCampaigns(); await refreshEmailLog();
        return { success: false, error: sendResult.message || "Campaign saved but send failed" };
      }
    }
    await refreshCampaigns(); await refreshEmailLog();
    return { success: true };
  };

  const deleteCampaign = async (campaignId) => {
    const response = await apiFetch(`/api/campaigns/${campaignId}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to delete campaign" };
    await refreshCampaigns();
    return { success: true };
  };

  const sendCampaignNow = async (campaignId) => {
    const response = await apiFetch(`/api/campaigns/${campaignId}/send`, { method: "POST" });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to send campaign" };
    await refreshCampaigns(); await refreshEmailLog();
    return { success: true };
  };

  const saveSchedule = async (scheduleData, editingId = null) => {
    const audience = buildAudiencePayload(scheduleData);
    const payload = {
      userId: scheduleData.userId || user?.id,
      title: scheduleData.title?.trim(),
      message: scheduleData.message?.trim(),
      date: scheduleData.date,
      time: scheduleData.time,
      channel: scheduleData.channel || settings.defaultChannel || "WhatsApp",
      mediaLink: scheduleData.mediaLink || "",
      mediaType: scheduleData.mediaType || "none",
      audienceSize: scheduleData.audienceSize || 0,
      ...audience,
    };
    const response = await apiFetch(
      editingId ? `/api/schedules/${editingId}` : "/api/schedules",
      { method: editingId ? "PUT" : "POST", body: JSON.stringify(payload) }
    );
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to save schedule" };
    await refreshSchedules(); await refreshCampaigns(); await refreshEmailLog();
    return { success: true };
  };

  const deleteSchedule = async (scheduleId) => {
    const response = await apiFetch(`/api/schedules/${scheduleId}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to delete schedule" };
    await refreshSchedules();
    return { success: true };
  };

  const saveContact = async (contactData, editingId = null) => {
    const payload = {
      userId: contactData.userId || user?.id,
      name: contactData.name?.trim(),
      email: contactData.email?.trim(),
      phone: contactData.phone?.trim(),
      group: contactData.group || "General",
      company: contactData.company || "",
      notes: contactData.notes || "",
    };
    const response = await apiFetch(
      editingId ? `/api/contacts/${editingId}` : "/api/contacts",
      { method: editingId ? "PUT" : "POST", body: JSON.stringify(payload) }
    );
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to save contact" };
    await refreshContacts(); await refreshContactGroups();
    return { success: true };
  };

  const deleteContact = async (contactId) => {
    const response = await apiFetch(`/api/contacts/${contactId}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to delete contact" };
    await refreshContacts(); await refreshContactGroups();
    return { success: true };
  };

  const bulkDeleteContacts = async (contactIds) => {
    const response = await apiFetch("/api/contacts/bulk-delete", {
      method: "POST",
      body: JSON.stringify({ contactIds }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to delete selected contacts" };
    await refreshContacts(); await refreshContactGroups();
    return { success: true, deletedCount: result.deletedCount || 0 };
  };

  const createContactGroup = async (name, selectedContactIds) => {
    const response = await apiFetch("/api/groups", {
      method: "POST",
      body: JSON.stringify({
        userId: user?.id,
        name: name.trim(),
        contacts: dedupe(selectedContactIds || []),
      }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to create group" };
    await refreshContactGroups(); await refreshContacts();
    return { success: true, group: result.group };
  };

  const deleteContactGroup = async (groupId) => {
    if (groupId === GENERAL_GROUP.id)
      return { success: false, error: "General group cannot be deleted" };
    const response = await apiFetch(`/api/groups/${groupId}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to delete group" };
    await refreshContactGroups(); await refreshContacts();
    return { success: true };
  };

  const updateProfile = async (profileData) => {
    const response = await apiFetch(`/api/auth/users/${user.id}`, {
      method: "PUT",
      body: JSON.stringify({
        name: profileData.name,
        email: profileData.email,
        contact: profileData.contact,
        address: profileData.address,
        organization: profileData.organization,
      }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to update profile" };
    const nextUser = normalizeRecord(result.user);
    setUser(nextUser);
    localStorage.setItem("user", JSON.stringify(nextUser));
    return { success: true };
  };

  const changePassword = async (currentPassword, password) => {
    const response = await apiFetch(`/api/auth/users/${user.id}`, {
      method: "PUT",
      body: JSON.stringify({ currentPassword, password }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to change password" };
    return { success: true };
  };

  const updateSettings = async (nextSettings) => {
    const response = await apiFetch(`/api/auth/users/${user.id}`, {
      method: "PUT",
      body: JSON.stringify({ workspaceSettings: { ...settings, ...nextSettings } }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to update settings" };
    const nextUser = normalizeRecord(result.user);
    setUser(nextUser);
    setSettings({ ...DEFAULT_SETTINGS, ...(nextUser.workspaceSettings || {}) });
    localStorage.setItem("user", JSON.stringify(nextUser));
    return { success: true };
  };

  const saveSubscriptionPlanChanges = async (plans) => {
    const response = await apiFetch("/api/subscription/plans", {
      method: "PUT",
      body: JSON.stringify({ plans }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to save plans" };
    await refreshSubscriptionPlans();
    return { success: true };
  };

  // chooseSubscriptionPlan ─────────────────────────────────────────────────
  // Called after Razorpay verifies payment. Uses the pre-fetched result from
  // verify-payment to sync state immediately — no extra round-trip needed.
  const chooseSubscriptionPlan = async (planId, prefetchedResult = null) => {
    if (prefetchedResult?.success && prefetchedResult?.user) {
      const nextUser = normalizeRecord(prefetchedResult.user);
      setUser(nextUser);
      localStorage.setItem("user", JSON.stringify(nextUser));
      setCurrentPlan({
        id: prefetchedResult.plan || planId,
        user: nextUser,
        planDetails: normalizeRecord(prefetchedResult.planDetails),
        subscriptionDetails:
          prefetchedResult.subscriptionDetails ||
          nextUser?.subscriptionDetails ||
          null,
      });
      return { success: true };
    }

    // Fallback: admin direct-assign path
    const response = await apiFetch("/api/subscription/user-plan", {
      method: "POST",
      body: JSON.stringify({ userId: user.id, planId }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to update plan" };
    const nextUser = normalizeRecord(result.user);
    setUser(nextUser);
    localStorage.setItem("user", JSON.stringify(nextUser));
    await refreshCurrentPlan(nextUser);
    return { success: true };
  };

  const submitContactInquiry = async (payload) => {
    const response = await fetch(buildApiUrl("/api/inquiries"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to send message" };
    return { success: true };
  };

  const markInquiryRead = async (inquiryId) => {
    const response = await apiFetch(`/api/inquiries/${inquiryId}/read`, { method: "PATCH" });
    const result = await response.json();
    if (response.ok && result.success) await refreshInquiries();
  };

  const respondToInquiry = async (inquiryId, message) => {
    const response = await apiFetch(`/api/inquiries/${inquiryId}/respond`, {
      method: "POST",
      body: JSON.stringify({ message }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to respond" };
    await refreshInquiries(); await refreshEmailLog();
    return { success: true };
  };

  const respondToCampaignReply = async (replyId, message) => {
    const response = await apiFetch(`/api/replies/${replyId}/respond`, {
      method: "POST",
      body: JSON.stringify({ message }),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to respond" };
    await refreshCampaignReplies(); await refreshEmailLog();
    return { success: true };
  };

  const removeInquiry = async (inquiryId) => {
    const response = await apiFetch(`/api/inquiries/${inquiryId}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to delete inquiry" };
    await refreshInquiries();
    return { success: true };
  };

  const removeCampaignReply = async (replyId) => {
    const response = await apiFetch(`/api/replies/${replyId}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to delete response" };
    await refreshCampaignReplies();
    return { success: true };
  };

  const removeEmailLog = async (emailLogId) => {
    const response = await apiFetch(`/api/inquiries/email-log/${emailLogId}`, {
      method: "DELETE",
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to delete fallback record" };
    await refreshEmailLog();
    return { success: true };
  };

  const updateManagedUser = async (userId, updates) => {
    const response = await apiFetch(`/api/auth/users/${userId}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to update user" };
    await refreshUsers();
    return { success: true, user: result.user };
  };

  const deleteManagedUser = async (userId) => {
    const response = await apiFetch(`/api/auth/users/${userId}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok || !result.success)
      return { success: false, error: result.message || "Unable to delete user" };
    await Promise.all([
      refreshUsers(),
      refreshContacts(),
      refreshCampaigns(),
      refreshSchedules(),
    ]);
    return { success: true };
  };

  const toggleTheme = () =>
    setThemeMode((current) => (current === "light" ? "dark" : "light"));

  const unreadNotifications = inquiries.filter((entry) => !entry.read).length;

  const value = {
    API_BASE,
    apiFetch,
    user,
    currentUser: user,
    token,
    isAuthenticated,
    isLoading,
    isAdmin,
    contacts,
    campaigns,
    schedules,
    users,
    organisations,
    settings,
    subscriptionPlans,
    currentPlan,
    inquiries,
    campaignReplies,
    emailLog,
    contactGroups,
    themeMode,
    unreadNotifications,
    login,
    logout,
    saveCampaign,
    sendCampaignNow,
    deleteCampaign,
    saveSchedule,
    deleteSchedule,
    saveContact,
    deleteContact,
    bulkDeleteContacts,
    createContactGroup,
    deleteContactGroup,
    updateProfile,
    changePassword,
    updateSettings,
    saveSubscriptionPlanChanges,
    chooseSubscriptionPlan,
    submitContactInquiry,
    markInquiryRead,
    respondToInquiry,
    respondToCampaignReply,
    removeInquiry,
    removeCampaignReply,
    removeEmailLog,
    updateManagedUser,
    deleteManagedUser,
    toggleTheme,
    refreshCurrentUser,
    refreshUsers,
    refreshContacts,
    refreshCampaigns,
    refreshSchedules,
    refreshContactGroups,
    refreshSubscriptionPlans,
    refreshCurrentPlan,
    refreshInquiries,
    refreshCampaignReplies,
    refreshEmailLog,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (!context)
    throw new Error("useAppContext must be used within an AppProvider");
  return context;
};

export default AppContext;
