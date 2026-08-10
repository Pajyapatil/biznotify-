export const DEFAULT_WORKSPACE_SETTINGS = {
  platformName: "BizNotify",
  supportEmail: "support@biznotify.com",
  timezone: "Asia/Calcutta",
  defaultChannel: "WhatsApp",
  quietHours: "22:00-08:00"
};

export const DEFAULT_SUBSCRIPTION_PLANS = [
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
  },
];

export const DEMO_USERS = [
  {
    name: "Demo Admin",
    email: "admin@gmail.com",
    password: "admin123",
    role: "admin",
    organization: "BizNotify",
    address: "Admin Workspace",
    contact: "+1-555-0100",
    status: "active",
    isEmailVerified: true,
    subscriptionStatus: "active",
    subscriptionPlan: "enterprise",
    workspaceSettings: DEFAULT_WORKSPACE_SETTINGS,
  },
  {
    name: "Demo User",
    email: "user@gmail.com",
    password: "user123",
    role: "user",
    organization: "BizNotify Demo",
    address: "User Workspace",
    contact: "+1-555-0101",
    status: "active",
    isEmailVerified: true,
    subscriptionStatus: "active",
    subscriptionPlan: "basic",
    workspaceSettings: DEFAULT_WORKSPACE_SETTINGS,
  },
];
