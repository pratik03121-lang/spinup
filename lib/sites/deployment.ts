import { z } from "zod";

export const checks = ["Content", "Images", "Responsive layout", "Navigation", "Forms", "SEO", "Domain review", "Dependencies", "Export review"] as const;
export const provisioning = ["Hosting", "SSL", "Database", "CMS", "Build", "Deployment", "WordPress", "Theme", "ACF", "Content import", "WooCommerce", "Payment testing"] as const;
const url = z.string().max(500).refine(value => {
  if (!value) return true;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch { return false; }
}, "Enter an HTTPS URL without credentials.");
export const deploymentSchema = z.object({
  merchant: url.optional(), website: url, dashboard: url, preview: url, provider: z.string().max(100),
  notes: z.string().max(3000), checks: z.array(z.enum(checks)),
  completed: z.array(z.enum(provisioning)), clientDownload: z.boolean(),
  readyRevision: z.string().optional(),
});
export type Deployment = z.infer<typeof deploymentSchema>;
