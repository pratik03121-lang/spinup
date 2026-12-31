"use client";

import { useActionState, useEffect, useEffectEvent, useLayoutEffect, useRef, useTransition } from "react";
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
  const [state,action,pending]=useActionState(operateLiveChat,{ok:false});
  return <div className="website-chat-composer">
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
