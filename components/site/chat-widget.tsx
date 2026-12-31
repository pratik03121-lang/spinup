"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { matchQuestion, topicLabels, type Answer, type Topic } from "@/lib/chat/assistant";
import { LiveChat } from "./live-chat";
import "./chat-widget.css";

export function ChatWidget({welcome,answers,live}:{welcome:string;answers:Partial<Record<Topic,Answer>>;live?:{slug:string;handoff:string;offline:string}}) {
  const [open,setOpen]=useState(false);
  const [input,setInput]=useState("");
  const [messages,setMessages]=useState<Answer[]>([]);
  const launcher=useRef<HTMLButtonElement>(null);
  const field=useRef<HTMLInputElement>(null);
  const log=useRef<HTMLDivElement>(null);
  const topics=Object.keys(answers) as Topic[];
  useEffect(()=>{if(open)(field.current??document.querySelector<HTMLButtonElement>("#spin-chat-panel button"))?.focus();},[open]);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;},[messages]);
  function close(){setOpen(false);launcher.current?.focus();}
  function reply(topic:Topic|"private"|null){
    const answer=topic==="private"
      ? {text:"Please keep personal details out of chat. Use a contact or booking link if you need to share them."}
      : (topic&&answers[topic])||{text:"I can’t answer that from this website. Try one of the topics below."};
    setMessages(previous=>[...previous.slice(-9),answer]);
  }
  function ask(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!input.trim()) return;
    reply(matchQuestion(input,topics));
    setInput("");
  }
  const botPanel=<>
      <div ref={log} role="log" aria-live="polite" aria-label="Assistant replies" className="spin-chat__log spin-chat__transcript">
        <p>{welcome}</p>
        {messages.map((message,index)=><div key={index}><p>{message.text}</p>
          {message.links?.map(item=><a key={item.href} href={item.href}>{item.label}</a>)}
        </div>)}
      </div>
      <div className="spin-chat__topics">{topics.map(topic=><button type="button" key={topic} onClick={()=>reply(topic)}>{topicLabels[topic]}</button>)}</div>
      {topics.length>0&&<form onSubmit={ask}>
        <input ref={field} value={input} onChange={event=>setInput(event.target.value)} maxLength={240} autoComplete="off" aria-label="Ask about this website" placeholder="Ask about this website"/>
        <button type="submit" disabled={!input.trim()}>Ask</button>
      </form>}
  </>;
  return <div className="spin-chat" onKeyDown={event=>{if(event.key==="Escape"&&open)close();}}>
    {open&&<section id="spin-chat-panel" className="spin-chat__panel" aria-label="Website assistant">
      <header><strong>Website assistant</strong><button type="button" onClick={close} aria-label="Close assistant">×</button></header>
      <p className="spin-chat__notice">Please don’t enter personal information here.</p>
      {live?<LiveChat {...live}>{botPanel}</LiveChat>:botPanel}
    </section>}
    <button ref={launcher} className="spin-chat__launcher" type="button" aria-expanded={open} aria-controls={open?"spin-chat-panel":undefined}
      onClick={()=>open?close():setOpen(true)}>{open?"Close assistant":"Chat with us"}</button>
  </div>;
}
