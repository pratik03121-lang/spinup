import "server-only";
import { createHash } from "node:crypto";
import type { LiveConversation } from "./live-schema";

export function liveChatRevision(chats:LiveConversation[]):string {
  const summary=chats.map(chat=>[chat.id,chat.state,chat.messages.length,chat.messages.at(-1)?.at]);
  return createHash("sha256").update(JSON.stringify(summary)).digest("hex");
}
