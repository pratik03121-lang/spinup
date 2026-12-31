"use client";

import { useEffect, useState } from "react";
import { readLiveChat, replyToLiveChat, startLiveChat } from "@/app/sites/live-chat-actions";
import { visitorMessages } from "@/lib/chat/live-schema";

export function LiveChat({slug,handoff,offline}:{slug:string;handoff:string;offline:string}) {
  const [session,setSession]=useState<{id:string;token:string}>();
  const [chat,setChat]=useState<Awaited<ReturnType<typeof readLiveChat>>>();
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const key="spinup:live:"+slug;
  useEffect(()=>{
    try {
      const value=JSON.parse(sessionStorage.getItem(key)??"null");
      if(typeof value?.id==="string"&&typeof value.token==="string")setSession(value);
    } catch { /* A blocked or invalid storage entry does not prevent chat. */ }
  },[key]);
  useEffect(()=>{
    if(!session||chat?.state==="closed") return;
    let active=true;
    let pending=false;
    async function poll() {
      if(!session||!active||pending||document.visibilityState!=="visible")return;
      pending=true;
      try {
        const result=await readLiveChat(slug,session.id,session.token);
        if(!active)return;
        if(result){setChat(result);setNotice("");}
        else {
          setSession(undefined);setChat(undefined);setNotice(offline);
          try {sessionStorage.removeItem(key);} catch {}
        }
      } catch {if(active)setNotice("Chat connection interrupted. Retrying…");}
      finally {pending=false;}
    }
    void poll();
    const timer=setInterval(poll,4000);
    return ()=>{active=false;clearInterval(timer);};
  },[session,slug,key,offline,chat?.state]);
  async function start() {
    setBusy(true);
    try {
      const result=await startLiveChat(slug);
      if("error" in result){setNotice(result.error??offline);return;}
      const credentials={id:result.id,token:result.token};
      setSession(credentials);
      setChat({state:result.state,messages:result.messages});
      try {sessionStorage.setItem(key,JSON.stringify(credentials));} catch {}
    } catch {setNotice(offline);}
    finally {setBusy(false);}
  }
  async function send(topic:string) {
    if(!session)return;
    setBusy(true);
    try {
      const result=await replyToLiveChat(slug,session.id,session.token,topic);
      if(result)setChat(result);
      else setNotice("Could not send this message.");
    } catch {setNotice("Could not send this message.");}
    finally {setBusy(false);}
  }
  return <div className="spin-chat__live">
    {!session&&<button type="button" disabled={busy} onClick={()=>void start()}>Talk to a person</button>}
    {notice&&<p role="status">{notice}</p>}
    {session&&chat&&<>
      <p>{chat.state==="waiting"?handoff:chat.state==="closed"?"The operator closed this chat.":"You’re connected to an operator."}</p>
      <div role="log" aria-live="polite" aria-label="Live chat replies" className="spin-chat__log">
        {chat.messages.map((message,index)=><p key={index}><strong>{message.role==="admin"?"Operator":"You"}</strong> {message.text}</p>)}
      </div>
      {chat.state!=="closed"&&<div className="spin-chat__topics">{Object.entries(visitorMessages).filter(([id])=>id!=="help").map(([id,text])=><button type="button" key={id} disabled={busy} onClick={()=>void send(id)}>{text}</button>)}</div>}
    </>}
  </div>;
}
