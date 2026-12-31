import Link from "next/link";
import { assertAdmin } from "@/lib/admin/auth";
import { liveStore } from "@/lib/chat/live-store";
import { readSites } from "@/lib/sites/store";
import { VisitorChatControls, ChatRefresh, ChatTranscript } from "@/components/admin/visitor-chat-controls";
import "./website-chat.css";

const statusLabels={waiting:"Waiting for reply",open:"Open",closed:"Closed"} as const;
const formatTime=(date:string)=>new Date(date).toISOString().slice(0,16).replace("T"," ")+" UTC";

export default async function WebsiteChatPage({searchParams}:{searchParams:Promise<{chat?:string}>}) {
  await assertAdmin();
  const {chat:id}=await searchParams;
  const [chats,sites]=await Promise.all([liveStore.available?liveStore.list():[],readSites()]);
  const siteNames=new Map(sites.map(site=>[site.id,site.business.name]));
  const selected=chats.find(chat=>chat.id===id)??(!id?chats[0]:undefined);
  return <div className="admin-page">
    <h1>Website live chat</h1>
    {liveStore.available?<><ChatRefresh/>
      <div className="website-chat-inbox">
        <nav className="website-chat-list" aria-label="Conversations">
          <h2>Conversations <small>{chats.length}</small></h2>
          {chats.length?<ul>{chats.map(chat=>{
            const time=chat.messages.at(-1)?.at??chat.createdAt;
            return <li key={chat.id}>
              <Link href={"/admin/chat?chat="+chat.id} aria-current={selected?.id===chat.id?"page":undefined}>
                <strong>{siteNames.get(chat.siteId)??"Website"}</strong>
                <span className="website-chat-status" data-state={chat.state}>{statusLabels[chat.state]}</span>
                <time dateTime={time}>{formatTime(time)}</time>
                {chat.messages.length>0&&<span className="website-chat-snippet">{chat.messages.at(-1)?.text}</span>}
              </Link>
            </li>;
          })}</ul>:<p>No visitor chats yet.</p>}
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
