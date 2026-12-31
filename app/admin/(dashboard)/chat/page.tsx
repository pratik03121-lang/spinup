import Link from "next/link";
import { assertAdmin } from "@/lib/admin/auth";
import { liveStore } from "@/lib/chat/live-store";
import { readSites } from "@/lib/sites/store";
import { VisitorChatControls, ChatRefresh } from "@/components/admin/visitor-chat-controls";

export default async function WebsiteChatPage({searchParams}:{searchParams:Promise<{chat?:string}>}) {
  await assertAdmin();
  const {chat:id}=await searchParams;
  const [chats,sites]=await Promise.all([liveStore.available?liveStore.list():[],readSites()]);
  const siteNames=new Map(sites.map(site=>[site.id,site.business.name]));
  const selected=chats.find(chat=>chat.id===id);
  return <div className="admin-page">
    <h1>Website live chat</h1>
    {liveStore.available?<><ChatRefresh/>
      <section className="admin-panel">
        <h2>Conversations</h2>
        {chats.length?<ul>{chats.map(chat=><li key={chat.id}>
          <Link href={"/admin/chat?chat="+chat.id}>{siteNames.get(chat.siteId)??"Website"} · {chat.state} · {new Date(chat.createdAt).toISOString().slice(0,16).replace("T"," ")} UTC</Link>
        </li>)}</ul>:<p>No visitor chats yet.</p>}
      </section>
      {selected&&<section className="admin-panel">
        <h2>{siteNames.get(selected.siteId)??"Website"} · {selected.state}</h2>
        <ul>{selected.messages.map((message,index)=><li key={index}><strong>{message.role==="admin"?"Operator":"Visitor"}</strong> {message.text}</li>)}</ul>
        <VisitorChatControls key={selected.id} id={selected.id} closed={selected.state==="closed"}/>
      </section>}
    </>:<p>Connect PostgreSQL to enable website chat on this deployment.</p>}
  </div>;
}
