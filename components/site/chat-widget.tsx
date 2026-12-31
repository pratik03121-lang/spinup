"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { resolveQuestion, suggestedQuestions, topicLabels, type Answer, type Topic } from "@/lib/chat/assistant";
import { LiveChat } from "./live-chat";
import "./chat-widget.css";

export function ChatWidget({name,welcome,answers,live}:{name:string;welcome:string;answers:Partial<Record<Topic,Answer>>;live?:{slug:string;handoff:string;offline:string}}) {
  const [open,setOpen]=useState(false);
  const [lastTopic,setLastTopic]=useState<Topic>();
  const [allTopics,setAllTopics]=useState(false);
  const [input,setInput]=useState("");
  const [messages,setMessages]=useState<{id:number;prompt:string;answer:Answer;at:string}[]>([]);
  const [pending,setPending]=useState<number|null>(null);
  const nextMessage=useRef(0);
  const launcher=useRef<HTMLButtonElement>(null);
  const closeButton=useRef<HTMLButtonElement>(null);
  const log=useRef<HTMLDivElement>(null);
  const topics=Object.keys(answers) as Topic[];
  const suggestions=suggestedQuestions(answers,lastTopic);
  const shownTopics=allTopics?topics.map(topic=>({topic,title:topicLabels[topic],question:undefined})):suggestions;
  const greeting=welcome.replace(/\s*Please (?:don’t|don't|do not) enter personal information here[.!]?/gi,"").trim();
  useEffect(()=>{if(open)closeButton.current?.focus();},[open]);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;},[messages,open,pending,allTopics]);
  useEffect(()=>{
    if(pending===null)return;
    const delay=window.matchMedia("(prefers-reduced-motion: reduce)").matches?0:420;
    const timer=window.setTimeout(()=>setPending(null),delay);
    return ()=>window.clearTimeout(timer);
  },[pending]);
  function close(){setOpen(false);launcher.current?.focus();}
  function reply(topic:Topic|"private"|null,question?:string,matchedAnswer?:Answer){
    if(pending!==null)return;
    const answer=topic==="private"
      ? {text:"Please keep personal details out of chat. Use a contact or booking link if you need to share them."}
      : matchedAnswer||(topic&&answers[topic])||{text:"I can’t answer that from this website. Try one of the topics below."};
    const prompt=topic==="private"?"Private details omitted":question?.trim()||(topic?topicLabels[topic]:"Question about this website");
    const id=nextMessage.current++;
    const at=new Intl.DateTimeFormat(undefined,{hour:"numeric",minute:"2-digit"}).format(new Date());
    if(topic&&topic!=="private")setLastTopic(topic);
    setPending(id);
    setAllTopics(false);
    setMessages(previous=>[...previous.slice(-9),{id,prompt,answer,at}]);
  }
  function ask(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!input.trim()||pending!==null) return;
    const result=resolveQuestion(input,answers,lastTopic);
    reply(result.topic,input,result.answer);
    setInput("");
  }
  const botPanel=<>
      <div ref={log} role="log" aria-live="polite" aria-label="Assistant replies" className="spin-chat__log spin-chat__transcript">
        {greeting&&messages.length<10&&<div className="spin-chat__incoming">
          <span className="spin-chat__mini-avatar" aria-hidden="true">✦</span>
          <p className="spin-chat__greeting">{greeting}</p>
        </div>}
        {messages.map(({id,prompt,answer,at})=><div key={id} className="spin-chat__exchange">
          <div className="spin-chat__prompt"><p>{prompt}</p><time>{at}</time></div>
          <div className="spin-chat__incoming"><span className="spin-chat__mini-avatar" aria-hidden="true">✦</span>
          {pending===id?<div className="spin-chat__typing" role="status" aria-label="Preparing reply"><i/><i/><i/></div>:
          <div className="spin-chat__answer">
            {answer.title&&<p className="spin-chat__answer-title" data-status={answer.status}>{answer.title}</p>}
            {answer.text&&<p className="spin-chat__answer-copy">{answer.text}</p>}
            {answer.today&&<div className="spin-chat__today"><span>Today</span><strong>{answer.today}</strong></div>}
            {answer.schedule?.length ? <details className="spin-chat__hours">
              <summary>Weekly hours</summary>
              <dl>{answer.schedule.map(row=><div key={row.day}><dt>{row.day}</dt><dd>{row.hours}</dd></div>)}</dl>
            </details> : null}
            {answer.faqs?.map((faq,index)=><details className="spin-chat__menu" key={index}>
              <summary>{faq.question}</summary><p className="spin-chat__faq-copy">{faq.answer}</p>
            </details>)}
            {answer.menu?.map((group,index)=><details className="spin-chat__menu" key={index}>
              <summary>{group.title}</summary>
              <ul>{group.items.map((item,itemIndex)=><li key={itemIndex}><span>{item.name}</span>{item.price&&<strong>{item.price}</strong>}</li>)}</ul>
            </details>)}
            {!!answer.links?.length&&<div className="spin-chat__actions">
              {answer.links.map(item=><a key={item.href} href={item.href}>{item.label}<span aria-hidden="true">↗</span></a>)}
            </div>}
            <time>{at}</time>
          </div>}</div>
        </div>)}
      {topics.length>0&&pending===null&&<div className="spin-chat__topics">
        {shownTopics.map(item=><button type="button" key={item.title} onClick={()=>{
          if(!item.question){reply(item.topic);return;}
          const result=resolveQuestion(item.question,answers,lastTopic);
          reply(result.topic,item.question,result.answer);
        }}>{item.title}</button>)}
        {(messages.length>0||topics.length>suggestions.length)&&<button type="button" className="spin-chat__more" aria-expanded={allTopics}
          onClick={()=>setAllTopics(!allTopics)}>{allTopics?"Hide topics":messages.length?"Suggested topics":"More topics"}</button>}
      </div>}
      </div>
      {topics.length>0&&<form onSubmit={ask}>
        <input value={input} onChange={event=>setInput(event.target.value)} maxLength={240} autoComplete="off" aria-label="Ask about this website" placeholder="Type a message…"/>
        <button type="submit" aria-label="Send question" disabled={!input.trim()||pending!==null}>↑</button>
      </form>}
  </>;
  return <div className="spin-chat" onKeyDown={event=>{if(event.key==="Escape"&&open)close();}}>
    {open&&<section id="spin-chat-panel" className="spin-chat__panel" aria-label="Website assistant">
      <header><div className="spin-chat__identity"><span className="spin-chat__avatar" aria-hidden="true">✦</span><div><strong>{name}</strong><span>Website assistant</span></div></div>
        <button ref={closeButton} type="button" onClick={close} aria-label="Close assistant">×</button>
      </header>

      {live?<LiveChat {...live}>{botPanel}</LiveChat>:botPanel}
      <p className="spin-chat__notice">Please don’t share personal information.</p>
    </section>}
    <button ref={launcher} className="spin-chat__launcher" type="button" aria-expanded={open} aria-controls={open?"spin-chat-panel":undefined}
      onClick={()=>open?close():setOpen(true)} aria-label={open?"Close assistant":"Chat with us"}><span aria-hidden="true" className={open?undefined:"spin-chat__launcher-icon"}>{open?"×":""}</span></button>
  </div>;
}
