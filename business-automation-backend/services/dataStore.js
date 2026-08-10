import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, "..", "data");
const dataFile = path.join(dataDir, "app-data.json");

const nowIso = () => new Date().toISOString();

const buildSeedSubscriptions = () => [
  {
    id: "basic",
    name: "Basic",
    price: 29,
    period: "month",
    features: [
      "Up to 1,000 messages/month",
      "Email support",
      "Basic analytics",
      "Single user",
    ],
    popular: false,
    color: "#0ea5e9",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: "pro",
    name: "Professional",
    price: 79,
    period: "month",
    features: [
      "Up to 10,000 messages/month",
      "Priority support",
      "Advanced analytics",
      "Up to 5 users",
      "API access",
      "Scheduled campaigns",
    ],
    popular: true,
    color: "#8b5cf6",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: 199,
    period: "month",
    features: [
      "Unlimited messages",
      "24/7 dedicated support",
      "Custom analytics",
      "Unlimited users",
      "Advanced API access",
      "Custom integrations",
      "SLA guarantee",
    ],
    popular: false,
    color: "#f59e0b",
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
];

const buildSeedUsers = () => {
  const adminId = randomUUID();
  const userId = randomUUID();

  return [
    {
      id: adminId,
      name: "Demo Admin",
      email: "admin@gmail.com",
      password: bcrypt.hashSync("admin123", 10),
      role: "admin",
      organization: "BizNotify",
      address: "Admin Workspace",
      contact: "+1-555-0100",
      status: "active",
      isEmailVerified: true,
      subscriptionStatus: "active",
      subscriptionPlan: "enterprise",
      workspaceSettings: {
        platformName: "BizNotify",
        supportEmail: "support@biznotify.com",
        timezone: "Asia/Calcutta",
        defaultChannel: "WhatsApp",
        quietHours: "22:00-08:00"
      },
      createdAt: nowIso(),
      updatedAt: nowIso(),
    },
    {
      id: userId,
      name: "Demo User",
      email: "user@gmail.com",
      password: bcrypt.hashSync("user123", 10),
      role: "user",
      organization: "BizNotify Demo",
      address: "User Workspace",
      contact: "+1-555-0101",
      status: "active",
      isEmailVerified: true,
      subscriptionStatus: "active",
      subscriptionPlan: "basic",
      workspaceSettings: {
        platformName: "BizNotify",
        supportEmail: "support@biznotify.com",
        timezone: "Asia/Calcutta",
        defaultChannel: "WhatsApp",
        quietHours: "22:00-08:00"
      },
      createdAt: nowIso(),
      updatedAt: nowIso(),
    },
  ];
};

const buildDefaultSettings = () => ({
  platformName: "BizNotify",
  supportEmail: "support@biznotify.com",
  timezone: "Asia/Calcutta",
  defaultChannel: "WhatsApp",
  quietHours: "22:00-08:00"
});

const createDefaultStore = () => ({
  meta: {
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  users: buildSeedUsers(),
  contacts: [],
  campaigns: [],
  schedules: [],
  subscriptions: buildSeedSubscriptions(),
  emailLog: [],
  inquiries: [],
  settings: buildDefaultSettings(),
});

const clone = (value) => JSON.parse(JSON.stringify(value));

let storeCache = null;
let writeChain = Promise.resolve();

const ensureDataFile = async () => {
  try {
    await fs.access(dataFile);
  } catch {
    await fs.mkdir(dataDir, { recursive: true });
    const seeded = createDefaultStore();
    await fs.writeFile(dataFile, JSON.stringify(seeded, null, 2), "utf8");
    storeCache = seeded;
  }
};

const loadStore = async () => {
  if (storeCache) {
    return storeCache;
  }

  await ensureDataFile();
  const fileContents = await fs.readFile(dataFile, "utf8");
  storeCache = JSON.parse(fileContents);
  return storeCache;
};

const persistStore = async (store) => {
  store.meta = {
    ...(store.meta || {}),
    updatedAt: nowIso(),
  };
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(dataFile, JSON.stringify(store, null, 2), "utf8");
  storeCache = store;
};

export const getStore = async () => clone(await loadStore());

export const updateStore = async (updater) => {
  let result;

  writeChain = writeChain.catch(() => undefined).then(async () => {
    const current = await loadStore();
    result = await updater(current);
    await persistStore(current);
  });

  await writeChain;
  return clone(result);
};

export const createId = () => randomUUID();
