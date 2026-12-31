"use client";

import { useActionState, useEffect, useEffectEvent, useTransition } from "react";
import { useRouter } from "next/navigation";
import { operateLiveChat } from "@/app/admin/live-chat-actions";
import { FormStatus } from "./fields";

export function ChatRefresh() {
  const router=useRouter();
  const [refreshing,startRefresh]=useTransition();
  const refresh=useEffectEvent(()=>{
    if(!refreshing&&document.visibilityState==="visible")startRefresh(()=>router.refresh());
  });
  useEffect(()=>{
    const onVisible=()=>refresh();
    const timer=setInterval(onVisible,2000);
    document.addEventListener("visibilitychange",onVisible);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener("visibilitychange",onVisible);
    };
  },[]);
  return null;
}

export function VisitorChatControls({id,closed}:{id:string;closed:boolean}) {
  const [state,action,pending]=useActionState(operateLiveChat,{ok:false});
  return <div>
    {!closed&&<form action={action} className="admin-form">
      <input type="hidden" name="id" value={id}/>
      <input type="hidden" name="operation" value="reply"/>
      <label>Reply<textarea name="message" placeholder="Keep personal and contact details out of chat" maxLength={600} required/></label>
      <button className="admin-button" disabled={pending}>Send reply</button>
    </form>}
    <form action={action}>
      <input type="hidden" name="id" value={id}/>
      <button name="operation" value={closed?"reopen":"close"} className="admin-button" disabled={pending}>{closed?"Reopen chat":"Close chat"}</button>
    </form>
    <FormStatus state={state}/>
  </div>;
}
