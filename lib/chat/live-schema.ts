import { z } from "zod";

export const visitorMessages = {
  help: "I’d like to talk to a person.",
  availability: "Could you help me with availability?",
  booking: "Could you help me with booking?",
  services: "I have a question about your services.",
  thanks: "Thank you.",
} as const;

export const liveMessageSchema = z.object({
  role:z.enum(["visitor","admin"]),
  text:z.string().min(1).max(600),
  at:z.iso.datetime(),
});
export const liveConversationSchema=z.object({
  id:z.uuid(),siteId:z.string().min(1).max(160),tokenHash:z.string().regex(/^[a-f0-9]{64}$/),
  state:z.enum(["waiting","open","closed"]), expiresAt:z.iso.datetime(),
  createdAt:z.iso.datetime(),messages:z.array(liveMessageSchema).max(100),
});
export type LiveConversation=z.infer<typeof liveConversationSchema>;
