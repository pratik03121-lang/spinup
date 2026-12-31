"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/admin/auth";
import { chatConfigSchema } from "@/lib/chat/config";
import { updateSite } from "@/lib/sites/store";
import { recordAudit } from "@/lib/sites/audit-log";
import type { ActionState } from "./actions";

export async function saveChatConfig(_state:ActionState,form:FormData):Promise<ActionState> {
  await assertAdmin();
  const live=form.has("liveChatEnabled");
  const bookingMode=form.get("bookingMode");
  const parsed=chatConfigSchema.safeParse({
    enabled:form.has("enabled"),botEnabled:form.has("botEnabled"),liveChatEnabled:live,
    bookingEnabled:bookingMode!=="none",mode:live?"bot_plus_live":"bot_only",bookingMode,
    welcomeMessage:form.get("welcomeMessage"),handoffMessage:form.get("handoffMessage"),offlineMessage:form.get("offlineMessage"),
    retentionDays:Number(form.get("retentionDays")),bookingRetentionDays:Number(form.get("bookingRetentionDays")),
    allowedTopics:[...new Set(form.getAll("topic"))],operatorEmail:String(form.get("operatorEmail")??"").trim()||undefined,
    requireConsentForBooking:true,collectContactMode:"email_or_phone",
  });
  if(!parsed.success) return {ok:false,message:parsed.error.issues[0].message};
  const id=String(form.get("siteId")??"");
  try {
    const site=await updateSite(id,current=>{
      if(parsed.data.bookingMode==="external_link" && !current.business.contact.reservationUrl) {
        throw new Error("Add a reservation URL in Business before selecting external booking.");
      }
      return {...current,chat:parsed.data};
    });
    await recordAudit({actorType:"admin",actorId:"master-admin",action:"chat.config_saved",entityType:"site",entityId:id,summary:"Saved website assistant settings"});
    revalidatePath(`/admin/sites/${id}`);
    revalidatePath(`/sites/${site.slug}`);
    return {ok:true,message:"Website assistant settings saved."};
  } catch(error) {
    return {ok:false,message:error instanceof Error?error.message:"Could not save settings."};
  }
}
