"use server";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { matchQuestion } from "@/lib/chat/assistant";
import { liveStore } from "@/lib/chat/live-store";
import { visitorMessages, type LiveConversation } from "@/lib/chat/live-schema";
import { getPublishedSiteBySlug } from "@/lib/sites/store";

const slugSchema=z.string().regex(/^[a-z0-9-]+$/).max(60);
const credentials=z.object({id:z.uuid(),token:z.string().regex(/^[0-9a-f]{64}$/)});
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");

async function enabled(slug:string) {
  if(!liveStore.available||!slugSchema.safeParse(slug).success) return;
  const site=await getPublishedSiteBySlug(slug);
  if(site?.chat?.enabled&&site.chat.liveChatEnabled&&site.chat.mode==="bot_plus_live") return site;
}
function publicChat(chat:LiveConversation) {
  return {state:chat.state,messages:chat.messages};
}

export async function startLiveChat(slug:string) {
  const site=await enabled(slug);
  if(!site?.chat) return {error:"Live chat is unavailable."};
  const token=randomBytes(32).toString("hex");
  const id=randomUUID();
  const now=new Date().toISOString();
  const chat:LiveConversation={id,siteId:site.id,tokenHash:digest(token),state:"waiting",createdAt:now,
    expiresAt:new Date(Date.now()+site.chat.retentionDays*86_400_000).toISOString(),
    messages:[{role:"visitor",at:now,text:visitorMessages.help}],
  };
  try {await liveStore.create(chat);}
  catch {return {error:"Live chat is busy or unavailable. Try again later."};}
  return {id,token,...publicChat(chat)};
}

export async function readLiveChat(slug:string,id:string,token:string) {
  if(!credentials.safeParse({id,token}).success) return null;
  const site=await enabled(slug);
  if(!site) return null;
  const chat=await liveStore.get(id);
  if(!chat||chat.siteId!==site.id||chat.tokenHash!==digest(token)) return null;
  return publicChat(chat);
}

export async function replyToLiveChat(slug:string,id:string,token:string,message:string) {
  if(!credentials.safeParse({id,token}).success) return {error:"This chat is unavailable."};
  const parsed=z.string().trim().min(1).max(600).safeParse(message);
  if(!parsed.success) return {error:"Enter a message of 1–600 characters."};
  const text=parsed.data.normalize("NFKC").replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g,"");
  if(!text.trim()||text.length>600) return {error:"Enter a message of 1–600 characters."};
  if(matchQuestion(text,[])==="private" ||
     /\b(?:name|email|phone|address|card number|passport)\s*[:=]|\b\d{1,6}\s+(?:[\w.-]+\s+){1,5}(?:street|st|avenue|ave|road|rd|lane|ln|boulevard|blvd|drive|dr)\b/i.test(text)) {
    return {error:"Please remove personal or contact details before sending."};
  }
  const site=await enabled(slug);
  if(!site) return {error:"Live chat is unavailable."};
  let sent=false;
  try {
    const chat=await liveStore.update(id,current=>{
      if(current.siteId!==site.id||current.tokenHash!==digest(token)||current.state==="closed") throw new Error("Chat unavailable.");
      const last=current.messages.findLast(message=>message.role==="visitor");
      if(current.messages.length>=100 || (last&&Date.now()-Date.parse(last.at)<2500)) return current;
      sent=true;
      return {...current,messages:[...current.messages,{role:"visitor",text,at:new Date().toISOString()}]};
    });
    if(!sent) return {error:chat.messages.length>=100?"This chat has reached its message limit.":"Wait a moment before sending another message."};
    return {chat:publicChat(chat)};
  } catch {return {error:"Could not send the message. This chat may have closed or expired."};}
}
