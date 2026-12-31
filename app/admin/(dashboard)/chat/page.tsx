import Link from "next/link";
import { notFound } from "next/navigation";
import { assertAdmin } from "@/lib/admin/auth";
import { liveChatRevision } from "@/lib/chat/live-revision";
import { liveStore } from "@/lib/chat/live-store";
import { readSites } from "@/lib/sites/store";
import { VisitorChatControls, ChatRefresh, ChatTranscript } from "@/components/admin/visitor-chat-controls";
import "./website-chat.css";

const statusLabels={waiting:"Waiting for reply",open:"Open",closed:"Closed"} as const;
const formatTime=(date:string)=>new Date(date).toISOString().slice(0,16).replace("T"," ")+" UTC";

export default async function WebsiteChatPage({searchParams}:{searchParams:Promise<{chat?:string;site?:string}>}) {
  await assertAdmin();
  const {chat:id,site:siteId}=await searchParams;
  const sites=await readSites();
  const scopedSite=siteId===undefined?undefined:sites.find(site=>site.id===siteId);
  if(siteId!==undefined&&!scopedSite) notFound();
  const chats=liveStore.available?await liveStore.list(scopedSite?.id):[];
  const siteNames=new Map(sites.map(site=>[site.id,site.business.name]));
  const selected=chats.find(chat=>chat.id===id)??(!id?chats[0]:undefined);
  return <div className="admin-page">
    {scopedSite&&<div className="admin-crumbs">
      <Link href={`/admin/sites/${encodeURIComponent(scopedSite.id)}?tab=assistant`}>← Website assistant settings</Link>
    </div>}
    <h1>{scopedSite?`${scopedSite.business.name} — Live chat`:"Website live chat"}</h1>
    {liveStore.available?<><ChatRefresh revision={liveChatRevision(chats)} siteId={scopedSite?.id}/>
      <div className="website-chat-inbox">
        <nav className="website-chat-list" aria-label="Conversations">
          <h2>Conversations <small>{chats.length}</small></h2>
          {chats.length?<ul>{chats.map(chat=>{
            const time=chat.messages.at(-1)?.at??chat.createdAt;
            return <li key={chat.id}>
              <a href={`/admin/chat?chat=${encodeURIComponent(chat.id)}${scopedSite?"&site="+encodeURIComponent(scopedSite.id):""}`} aria-current={selected?.id===chat.id?"page":undefined}>
                <strong>{siteNames.get(chat.siteId)??"Website"}</strong>
                <span className="website-chat-status" data-state={chat.state}>{statusLabels[chat.state]}</span>
                <time dateTime={time}>{formatTime(time)}</time>
                {chat.messages.length>0&&<span className="website-chat-snippet">{chat.messages.at(-1)?.text}</span>}
              </a>
            </li>;
          })}</ul>:<p>{scopedSite?"No visitor chats for this site yet.":"No visitor chats yet."}</p>}
        </nav>
        <section className="website-chat-detail" aria-label="Selected conversation">
          {selected?<><header>
            <h2>{siteNames.get(selected.siteId)??"Website"}</h2>
            <span className="website-chat-status" data-state={selected.state}>{statusLabels[selected.state]}</span>
          </header>
          <ChatTranscript key={selected.id} messages={selected.messages}/>
          <VisitorChatControls key={selected.id} id={selected.id} closed={selected.state==="closed"}/>
          </>:<p className="website-chat-empty">{id?"This conversation is unavailable. Select another chat.":"New conversations will appear here."}</p>}
        </section>
      </div>
    </>:<p>Connect PostgreSQL to enable website chat on this deployment.</p>}
  </div>;
}
