"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/admin/auth";
import { liveStore } from "@/lib/chat/live-store";
import { containsPrivateDetails, normalizeChatText } from "@/lib/chat/assistant";
import { recordAudit } from "@/lib/sites/audit-log";
import type { ActionState } from "./actions";

export async function operateLiveChat(_previous:ActionState,data:FormData):Promise<ActionState> {
  await assertAdmin();
  const id=z.uuid().safeParse(data.get("id"));
  const action=data.get("operation");
  if(!id.success||!liveStore.available|| (action!=="reply"&&action!=="close"&&action!=="reopen")) return {ok:false,message:"Invalid chat action."};
  const message=z.string().trim().min(1).max(600).safeParse(data.get("message"));
  const raw=message.success?normalizeChatText(message.data):"";
  if(action==="reply"&&(!raw||raw.length>600||containsPrivateDetails(raw))) {
    return {ok:false,message:"Enter a reply without contact details or personal information."};
  }
  try {
    await liveStore.update(id.data,chat=>{
      if(action==="close") return {...chat,state:"closed"};
      if(action==="reopen") return {...chat,state:"open"};
      if(chat.state==="closed"||chat.messages.length>=100) throw new Error("Chat is closed or has reached its message limit.");
      return {...chat,state:"open",messages:[...chat.messages,{role:"admin",text:raw,at:new Date().toISOString()}]};
    });
    if(action!=="reply") await recordAudit({ actorType:"admin",actorId:"master-admin",action:"chat."+action,entityType:"website_chat",entityId:id.data,summary:"Updated visitor chat status" });
    revalidatePath("/admin/chat");
    return {ok:true,message:action==="reply"?"Reply sent.":"Chat status updated."};
  } catch {return {ok:false,message:"Could not update the chat. It may have expired or reached its message limit."};}
}
