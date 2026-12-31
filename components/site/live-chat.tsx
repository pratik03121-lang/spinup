"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { readLiveChat, replyToLiveChat, startLiveChat } from "@/app/sites/live-chat-actions";


export function LiveChat({slug,handoff,offline,children}:{slug:string;handoff:string;offline:string;children:ReactNode}) {
  const [session,setSession]=useState<{id:string;token:string}>();
  const [chat,setChat]=useState<Awaited<ReturnType<typeof readLiveChat>>>();
  const [busy,setBusy]=useState(false);
  const [input,setInput]=useState("");
  const [sendError,setSendError]=useState("");
  const log=useRef<HTMLDivElement>(null);
  const composer=useRef<HTMLInputElement>(null);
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
    const timer=setInterval(poll,1500);
    function refreshOnReturn() {void poll();}
    document.addEventListener("visibilitychange",refreshOnReturn);
    return ()=>{
      active=false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange",refreshOnReturn);
    };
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
  const state=chat?.state;
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;},[chat?.messages.length]);
  useEffect(()=>{if(state==="waiting"||state==="open")composer.current?.focus();},[state]);
  async function send(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!session||busy||!input.trim())return;
    setBusy(true);
    setSendError("");
    try {
      const result=await replyToLiveChat(slug,session.id,session.token,input);
      if(result.chat){setChat(result.chat);setInput("");}
      else setSendError(result.error??"Could not send this message.");
    } catch {setSendError("Could not send this message.");}
    finally {setBusy(false);}
  }
  if(!session) return <>
    {children}
    {notice&&<p role="status">{notice}</p>}
    <button type="button" className="spin-chat__handoff" disabled={busy} onClick={()=>void start()}>{busy?"Connecting…":"Talk to a person"}</button>
  </>;
  return <>
    <p className="spin-chat__state" role="status">{notice || (state==="waiting"?handoff:state==="closed"?"The operator closed this chat.":state==="open"?"Connected to an operator.":"Loading live chat…")}</p>
    <div ref={log} role="log" aria-live="polite" aria-label="Live chat replies" className="spin-chat__log spin-chat__transcript">
      {chat?.messages.map((message,index)=><p key={index} className={`spin-chat__message spin-chat__message--${message.role}`}>
        <strong>{message.role==="admin"?"Operator":"You"}</strong><br/>{message.text}<time dateTime={message.at}>{new Date(message.at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</time>
      </p>)}
    </div>
    {sendError&&<p role="alert" className="spin-chat__state">{sendError}</p>}
    {state&&state!=="closed"&&<form onSubmit={send}>
      <input ref={composer} value={input} onChange={event=>setInput(event.target.value)} aria-label="Message the operator"
        placeholder="Message the operator" maxLength={600} autoComplete="off" />
      <button type="submit" disabled={busy||!input.trim()}>Send</button>
    </form>}
    {state==="closed"&&<button className="spin-chat__handoff" type="button" onClick={()=>{
      setSession(undefined);setChat(undefined);setSendError("");setNotice("");
      try{sessionStorage.removeItem(key);}catch{}
    }}>Back to assistant</button>}
  </>;
}
