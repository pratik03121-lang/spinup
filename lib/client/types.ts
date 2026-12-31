export type ClientAccount = {
  id: string;
  email: string;
  passwordHash: string;
  siteId: string;
  employeeId: string | null;
  selectedPlan?: "starter" | "growth" | "pro" | "custom" | null;
  selectedTechnology?: import("../sites/plans").ThemeTechnology;
  technologyRequest?: string;
  selectedThemeId?: string | null;
  isActive: boolean;
  sessionVersion: string;
  credentialsSentAt: string | null;
  welcomeCompletedAt: string | null;
  launchStage: "setup" | "submitted" | "in_progress" | "live";
  launchSubmittedAt: string | null;
  launchStartedAt: string | null;
  launchCompletedAt: string | null;
  launchSubmission: ClientLaunchSubmission | null;
  addonRequests: ClientAddonRequest[];
  createdAt: string;
  updatedAt: string;
};

export type ClientLaunchSection = {
  sectionId: string;
  title: string;
  body: string;
  image: string;
  imageAlt: string;
  primaryLabel: string;
  secondaryLabel: string;
};

export type ClientLaunchSubmission = {
  submittedAt: string;
  sections: ClientLaunchSection[];
};

export type ClientAddonKey = "backlinks" | "guest-posts" | "ai-seo" | "geo" | "website-assistant";

export type ClientAddonRequest = {
  id: string;
  addon: ClientAddonKey;
  requestedAt: string;
  status: "requested" | "in_progress" | "complete" | "approved" | "rejected";
};

export type ClientAccountsDatabase = {
  updated_at: string;
  clients: ClientAccount[];
};

export type ClientSession = Pick<ClientAccount, "id" | "email" | "siteId" | "welcomeCompletedAt">;

export type ClientAccountView = Omit<ClientAccount, "passwordHash" | "sessionVersion">;

export type ClientActionState = {
  ok: boolean;
  message?: string;
};
