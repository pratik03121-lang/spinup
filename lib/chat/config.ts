import { z } from "zod";

export const chatTopics = ["hours","location","contact","services","booking","faq","about"] as const;
export const chatConfigSchema = z.object({
  enabled:z.boolean(),
  botEnabled:z.boolean(),
  liveChatEnabled:z.boolean(),
  bookingEnabled:z.boolean(),
  mode:z.enum(["bot_only","bot_plus_live"]),
  welcomeMessage:z.string().trim().min(1).max(500),
  handoffMessage:z.string().trim().min(1).max(500),
  offlineMessage:z.string().trim().min(1).max(500),
  bookingMode:z.enum(["none","external_link","internal_request"]),
  requireConsentForBooking:z.literal(true),
  collectContactMode:z.literal("email_or_phone"),
  retentionDays:z.number().int().min(1).max(365),
  bookingRetentionDays:z.number().int().min(1).max(365),
  allowedTopics:z.array(z.enum(chatTopics)).max(chatTopics.length),
  operatorEmail:z.email().max(254).optional(),
});
export type ChatConfig = z.infer<typeof chatConfigSchema>;

export const defaultChatConfig: ChatConfig = {
  enabled:false,botEnabled:false,liveChatEnabled:false,bookingEnabled:false,mode:"bot_only",
  welcomeMessage:"Ask me about this website. Please don’t enter personal information here.",
  handoffMessage:"Your request for human help has been received.",
  offlineMessage:"Nobody is available right now. Please use the contact details on this website.",
  bookingMode:"none",requireConsentForBooking:true,collectContactMode:"email_or_phone",
  retentionDays:30,bookingRetentionDays:90,allowedTopics:[...chatTopics],
};
