import "server-only";
import { promises as fs } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { z } from "zod";
import { hasClientDatabase, needsClientDatabase, websiteChatStore } from "../client/postgres";
import { liveConversationSchema, type LiveConversation } from "./live-schema";

const file=path.join(process.cwd(),"data","website-chats.json");
const schema=z.array(liveConversationSchema);
let queue:Promise<unknown>=Promise.resolve();

function local<T>(change:(rows:LiveConversation[])=>T,write:boolean):Promise<T> {
  const run=queue.then(async()=>{
    let saved:LiveConversation[]=[];
    try {saved=schema.parse(JSON.parse(await fs.readFile(file,"utf8")));}
    catch(error) {if((error as NodeJS.ErrnoException).code!=="ENOENT")throw error;}
    const now=new Date().toISOString();
    const rows=saved.filter(chat=>chat.expiresAt>now);
    const result=change(rows);
    if(write || rows.length!==saved.length) {
      const temp=file+"."+randomUUID()+".tmp";
      try {
        await fs.mkdir(path.dirname(file),{recursive:true});
        await fs.writeFile(temp,JSON.stringify(schema.parse(rows)),{mode:0o600});
        await fs.rename(temp,file);
      } finally {
        await fs.rm(temp,{force:true});
      }
    }
    return result;
  });
  queue=run.then(()=>undefined,()=>undefined);
  return run;
}

export const liveStore = {
  available: !needsClientDatabase,
  list: (siteId?:string) => hasClientDatabase ? websiteChatStore.list(siteId) : local(rows=>{
    const rank={waiting:0,open:1,closed:2};
    return rows.filter(row=>siteId===undefined||row.siteId===siteId).sort((a,b)=>rank[a.state]-rank[b.state]||b.createdAt.localeCompare(a.createdAt)).slice(0,200);
  },false),
  get: (id:string) => hasClientDatabase ? websiteChatStore.get(id) : local(rows=>rows.find(row=>row.id===id),false),
  create: (chat:LiveConversation) => hasClientDatabase ? websiteChatStore.create(chat) : local(rows=>{
    const site=rows.filter(row=>row.siteId===chat.siteId);
    const cutoff=new Date(Date.now()-60_000).toISOString();
    if(site.filter(row=>row.state!=="closed").length>=100 || site.filter(row=>row.createdAt>=cutoff).length>=10) throw new Error("Chat is busy. Try again later.");
    rows.push(chat);
  },true),
  update: (id:string, mutate:(chat:LiveConversation)=>LiveConversation) => hasClientDatabase ? websiteChatStore.update(id,mutate) : local(rows=>{
    const index=rows.findIndex(row=>row.id===id);
    if(index<0)throw new Error("This chat has expired.");
    return rows[index]=mutate(rows[index]);
  },true),
};
