"use client";

import { useActionState } from "react";
import { saveChatConfig } from "@/app/admin/chat-config-actions";
import { chatTopics, type ChatConfig } from "@/lib/chat/config";
import { FormStatus, SubmitButton } from "./fields";

export function ChatConfigForm({siteId,config}:{siteId:string;config:ChatConfig}) {
  const [state,action]=useActionState(saveChatConfig,{ok:false});
  return <form action={action} className="admin-form admin-panel">
    <h2>Website assistant settings</h2>
    <p>Enable the widget and website assistant to show chat on the published site. Human handoff and internal booking are not available in this release.</p>
    <input name="siteId" type="hidden" value={siteId}/>
    <label><input name="enabled" type="checkbox" defaultChecked={config.enabled}/> Enable widget</label>
    <label><input name="botEnabled" type="checkbox" defaultChecked={config.botEnabled}/> Website assistant</label>
    <label><input name="liveChatEnabled" type="checkbox" defaultChecked={config.liveChatEnabled}/> Human handoff</label>
    <label>Booking mode<select name="bookingMode" defaultValue={config.bookingMode}>
      <option value="none">Off</option><option value="external_link">Reservation link</option><option value="internal_request">Request form</option>
    </select></label>
    {(["welcomeMessage","handoffMessage","offlineMessage"] as const).map((field,index)=><label key={field}>
      {["Welcome message","Handoff message","Offline message"][index]}
      <textarea name={field} required maxLength={500} defaultValue={config[field]}/>
    </label>)}
    <fieldset><legend>Allowed topics</legend>{chatTopics.map(topic=><label key={topic}>
      <input name="topic" type="checkbox" value={topic} defaultChecked={config.allowedTopics.includes(topic)}/> {topic}
    </label>)}</fieldset>
    <label>Operator email<input name="operatorEmail" type="email" maxLength={254} defaultValue={config.operatorEmail}/></label>
    <label>Transcript retention (days)<input name="retentionDays" required type="number" min={1} max={365} defaultValue={config.retentionDays}/></label>
    <label>Booking retention (days)<input name="bookingRetentionDays" required type="number" min={1} max={365} defaultValue={config.bookingRetentionDays}/></label>
    <FormStatus state={state}/>
    <SubmitButton>Save assistant settings</SubmitButton>
  </form>;
}
