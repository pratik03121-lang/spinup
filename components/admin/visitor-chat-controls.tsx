"use client";

import { useActionState, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { operateLiveChat } from "@/app/admin/live-chat-actions";
import { FormStatus } from "./fields";

export function ChatRefresh({revision,siteId}:{revision:string;siteId?:string}) {
  const router=useRouter();
  const [refreshing,startRefresh]=useTransition();
  const refresh=useEffectEvent((next:string)=>{
    if(!refreshing&&next!==revision)startRefresh(()=>router.refresh());
  });
  useEffect(()=>{
    let active=true;
    let controller:AbortController|undefined;
    async function check() {
      if(!active||controller||document.visibilityState!=="visible")return;
      controller=new AbortController();
      try {
        const path=siteId?`/api/admin/chat-revision?site=${encodeURIComponent(siteId)}`:"/api/admin/chat-revision";
        const response=await fetch(path,{cache:"no-store",signal:controller.signal});
        if(!response.ok||!active)return;
        const result=await response.json();
        if(active&&typeof result.revision==="string")refresh(result.revision);
      } catch { /* The next poll retries. */ }
      finally {controller=undefined;}
    }
    const timer=setInterval(check,2000);
    document.addEventListener("visibilitychange",check);
    return ()=>{
      active=false;
      clearInterval(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange",check);
    };
  },[siteId]);
  return null;
}

export function ChatTranscript({messages}:{messages:{role:"visitor"|"admin";text:string;at:string}[]}) {
  const scroll=useRef<HTMLOListElement>(null);
  const following=useRef(true);
  useLayoutEffect(()=>{
    if(following.current&&scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight;
  },[messages.length]);
  return <ol ref={scroll} className="website-chat-transcript" role="log" aria-label="Conversation transcript" tabIndex={0}
    onScroll={event=>{
      const {scrollHeight,scrollTop,clientHeight}=event.currentTarget;
      following.current=scrollHeight-scrollTop-clientHeight<55;
    }}>
    {messages.map((message,index)=><li key={index} className="website-chat-message" data-role={message.role}>
      <strong>{message.role==="admin"?"Operator":"Visitor"}</strong>
      <time dateTime={message.at}>{message.at.slice(11,16)} UTC</time>
      <p>{message.text}</p>
    </li>)}
  </ol>;
}

export function VisitorChatControls({id,closed}:{id:string;closed:boolean}) {
  const [draft,setDraft]=useState("");
  const [state,action,pending]=useActionState(async (previous:Awaited<ReturnType<typeof operateLiveChat>>,data:FormData)=>{
    const result=await operateLiveChat(previous,data);
    if(result.ok&&data.get("operation")==="reply")setDraft("");
    return result;
  },{ok:false});
  return <div className="website-chat-composer">
    {!closed&&<form action={action} className="admin-form">
      <input type="hidden" name="id" value={id}/>
      <input type="hidden" name="operation" value="reply"/>
      <label>Reply<textarea name="message" value={draft} readOnly={pending} onChange={event=>setDraft(event.target.value)} placeholder="Keep personal and contact details out of chat" maxLength={600} required/></label>
      <button className="admin-button" disabled={pending}>Send reply</button>
    </form>}
    <form action={action}>
      <input type="hidden" name="id" value={id}/>
      <button name="operation" value={closed?"reopen":"close"} className="admin-button" disabled={pending}>{closed?"Reopen chat":"Close chat"}</button>
    </form>
    <FormStatus state={state}/>
  </div>;
}
