import { z } from "zod";

export const formCopy = {
  contactTitle: "Get in touch",
  contactIntro: "Send a question or tell us how we can help.",
  nameLabel: "Your name",
  emailLabel: "Email address",
  phoneLabel: "Phone (optional)",
  messageLabel: "Message",
  contactButton: "Send message",
  contactThanks: "Thank you. Your message has been received.",
  subscribeTitle: "Stay in the loop",
  subscribeIntro: "Get news and updates in your inbox.",
  consent: "I agree to receive email updates from this business.",
  subscribeButton: "Subscribe",
  subscribeThanks: "Thank you for subscribing.",
};
export type CopyKey = keyof typeof formCopy;
export const formKeys = Object.keys(formCopy) as CopyKey[];
export const formsSchema = z.object({
  contact: z.boolean().default(true),
  subscribe: z.boolean().default(true),
  phone: z.boolean().default(true),
  privacyUrl: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2048)]).default(""),
  ...Object.fromEntries(formKeys.map(key => [key, z.string().trim().min(1).max(300).default(formCopy[key])])) as
    Record<CopyKey, z.ZodDefault<z.ZodString>>,
});
export type FormSettings = z.infer<typeof formsSchema>;
export const defaultForms = formsSchema.parse({});
export type LeadKind = "contact" | "subscribe";
export type Lead = {
  id: string; kind: LeadKind; email: string; created: string; page: string;
  name?: string; phone?: string; message?: string; consent?: string;
};
