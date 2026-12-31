"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { matchQuestion, topicLabels, type Answer, type Topic } from "@/lib/chat/assistant";
import { LiveChat } from "./live-chat";
import "./chat-widget.css";

export function ChatWidget({name,welcome,answers,live}:{name:string;welcome:string;answers:Partial<Record<Topic,Answer>>;live?:{slug:string;handoff:string;offline:string}}) {
  const [open,setOpen]=useState(false);
  const [allTopics,setAllTopics]=useState(false);
  const [input,setInput]=useState("");
  const [messages,setMessages]=useState<{id:number;prompt:string;answer:Answer}[]>([]);
  const nextMessage=useRef(0);
  const launcher=useRef<HTMLButtonElement>(null);
  const closeButton=useRef<HTMLButtonElement>(null);
  const log=useRef<HTMLDivElement>(null);
  const topics=Object.keys(answers) as Topic[];
  const featured=["hours","services","booking"].filter(topic=>topics.includes(topic as Topic)) as Topic[];
  const initialTopics=featured.length?featured:topics.slice(0,3);
  const shownTopics=allTopics?topics:initialTopics;
  const greeting=welcome.replace(/\s*Please (?:don’t|don't|do not) enter personal information here[.!]?/gi,"").trim();
  useEffect(()=>{if(open)closeButton.current?.focus();},[open]);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;},[messages]);
  function close(){setOpen(false);launcher.current?.focus();}
  function reply(topic:Topic|"private"|null){
    const answer=topic==="private"
      ? {text:"Please keep personal details out of chat. Use a contact or booking link if you need to share them."}
      : (topic&&answers[topic])||{text:"I can’t answer that from this website. Try one of the topics below."};
    const prompt=topic==="private"?"Private details omitted":topic?topicLabels[topic]:"Question about this website";
    const id=nextMessage.current++;
    setMessages(previous=>[...previous.slice(-9),{id,prompt,answer}]);
  }
  function ask(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!input.trim()) return;
    reply(matchQuestion(input,topics));
    setInput("");
  }
  const botPanel=<>
      <div ref={log} role="log" aria-live="polite" aria-label="Assistant replies" className="spin-chat__log spin-chat__transcript">
        {messages.length===0&&greeting&&<p className="spin-chat__greeting">{greeting}</p>}
        {messages.map(({id,prompt,answer})=><div key={id} className="spin-chat__exchange">
          <p className="spin-chat__prompt">{prompt}</p>
          <div className="spin-chat__answer"><p>{answer.text}</p>
            {answer.schedule?.length ? <details className="spin-chat__hours">
              <summary>Weekly hours</summary>
              <dl>{answer.schedule.map(row=><div key={row.day}><dt>{row.day}</dt><dd>{row.hours}</dd></div>)}</dl>
            </details> : null}
            {answer.menu?.map((group,index)=><details className="spin-chat__menu" key={index}>
              <summary>{group.title}</summary>
              <ul>{group.items.map((item,itemIndex)=><li key={itemIndex}><span>{item.name}</span>{item.price&&<strong>{item.price}</strong>}</li>)}</ul>
            </details>)}
            {answer.links?.map(item=><a key={item.href} href={item.href}>{item.label} <span aria-hidden="true">↗</span></a>)}
          </div>
        </div>)}
      </div>
      {topics.length>0&&<div className="spin-chat__topics">
        {shownTopics.map(topic=><button type="button" key={topic} onClick={()=>reply(topic)}>{topicLabels[topic]}</button>)}
        {topics.length>initialTopics.length&&<button type="button" className="spin-chat__more" aria-expanded={allTopics}
          onClick={()=>setAllTopics(!allTopics)}>{allTopics?"Fewer topics":"More topics"}</button>}
      </div>}
      {topics.length>0&&<form onSubmit={ask}>
        <input value={input} onChange={event=>setInput(event.target.value)} maxLength={240} autoComplete="off" aria-label="Ask about this website" placeholder="Ask a question"/>
        <button type="submit" aria-label="Send question" disabled={!input.trim()}>↑</button>
      </form>}
  </>;
  return <div className="spin-chat" onKeyDown={event=>{if(event.key==="Escape"&&open)close();}}>
    {open&&<section id="spin-chat-panel" className="spin-chat__panel" aria-label="Website assistant">
      <header><div className="spin-chat__identity"><span className="spin-chat__avatar" aria-hidden="true">✦</span><div><strong>{name}</strong><span>Website assistant</span></div></div>
        <button ref={closeButton} type="button" onClick={close} aria-label="Close assistant">×</button>
      </header>
      <p className="spin-chat__notice">Please don’t enter personal information here.</p>
      {live?<LiveChat {...live}>{botPanel}</LiveChat>:botPanel}
    </section>}
    <button ref={launcher} className="spin-chat__launcher" type="button" aria-expanded={open} aria-controls={open?"spin-chat-panel":undefined}
      onClick={()=>open?close():setOpen(true)}>{open?"Close assistant":"Chat with us"}</button>
  </div>;
}
