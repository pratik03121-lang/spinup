export const editor = `"use client";
import {useState} from "react";
import type {Site,Theme} from "@/lib/sites/types";

type Document={site:Site;theme:Theme};
export default function Fields({initial,media}:{initial:Document;media:string[]}) {
  const [source,setSource]=useState(JSON.stringify(initial,null,2));
  const [index,choose]=useState(0);
  let doc:Document;
  const advanced=<details><summary>Advanced settings and full document</summary>
    <textarea aria-label="Website document" rows={24} value={source} onChange={e=>setSource(e.target.value)}/></details>;
  const hidden=<input type="hidden" name="document" value={source}/>;
  try {doc=JSON.parse(source);if(!doc.site?.business || !Array.isArray(doc.site.pages) || !doc.site.pages.length || doc.site.pages.some(p=>!Array.isArray(p?.sections) || p.sections.some(s=>!s || (s.body && !Array.isArray(s.body)))))throw Error();}
  catch {return <>{hidden}<p>Check the document format.</p>{advanced}</>;}
  const {site}=doc;
  const page=site.pages[index] ?? site.pages[0];
  const save=()=>setSource(JSON.stringify(doc,null,2));
  const edit=(label:string,value:string,apply:(value:string)=>void,list?:string)=><label>{label}
    <input list={list} value={value} onChange={e=>{apply(e.target.value);save()}}/></label>;
  return <>
    {hidden}
    <datalist id="assets">{media.map(path=><option value={path} key={path}/>)}</datalist>
    <details><summary>Business and branding</summary>
      {edit("Business name",site.business.name,v=>site.business.name=v)}
      {edit("Tagline",site.business.tagline,v=>site.business.tagline=v)}
      {edit("Logo",site.logo||"",v=>site.logo=v,"assets")}
      {edit("Accent colour",doc.theme.tokens.accent,v=>doc.theme.tokens.accent=v)}
      {edit("Footer",site.footerText||"",v=>site.footerText=v)}
    </details>
    <label>Page <select value={page.id} onChange={e=>choose(site.pages.findIndex(p=>p.id===e.target.value))}>
      {site.pages.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
    <button type="button" onClick={()=>{
      const p=structuredClone(page); p.id=crypto.randomUUID();p.title="New page";p.slug="page-"+p.id.slice(0,8);
      p.showInNav=false;p.seo={noIndex:true};site.pages.push(p);choose(site.pages.length-1);save();
    }}>Duplicate page</button>
    {page.slug!=="home" && <button type="button" onClick={()=>{if(confirm("Remove this page?")){site.pages.splice(index,1);choose(0);save()}}}>Delete page</button>}
    {edit("Title",page.title,v=>page.title=v)}
    {page.slug!=="home" && edit("Slug",page.slug,v=>page.slug=v)}
    <label><input type="checkbox" checked={page.showInNav} onChange={e=>{page.showInNav=e.target.checked;save()}}/> Show in navigation</label>
    {edit("SEO title",page.seoTitle,v=>page.seoTitle=v)}
    {edit("Meta description",page.seoDescription,v=>page.seoDescription=v)}
    <h2>Sections</h2>
    {page.sections.map((s,i)=><details key={s.id}><summary>{s.type} · {s.title}</summary>
      {edit("Heading",s.title||"",v=>s.title=v)}
      <label>Text<textarea rows={4} value={(s.body||[]).join("\\n")} onChange={e=>{s.body=e.target.value.split("\\n");save()}}/></label>
      {edit("Image",s.image||"",v=>s.image=v,"assets")}
      {edit("Alternative text",s.imageAlt||"",v=>s.imageAlt=v)}
      <button type="button" disabled={i===0} onClick={()=>{page.sections.splice(i-1,0,...page.sections.splice(i,1));save()}}>Move up</button>
      <button type="button" onClick={()=>{s.hidden=!s.hidden;save()}}>{s.hidden?"Show":"Hide"}</button>
      <button type="button" disabled={page.sections.length===1} onClick={()=>{if(confirm("Remove section?")){page.sections.splice(i,1);save()}}}>Remove</button>
    </details>)}
    <button type="button" onClick={()=>{page.sections.push({id:crypto.randomUUID(),type:"text",title:"New section"});save()}}>Add text section</button>
    {advanced}
  </>;
}
`;

export const mediaRoute = `import {db} from "@/lib/sites/store";
export async function GET(_:Request,{params}:{params:Promise<{name:string}>}){
  const {name}=await params;
  if(!/^[0-9a-f-]{36}[.]webp$/.test(name))return new Response(null,{status:404});
  const conn=db();
  try {
    const row=conn.prepare("SELECT data FROM uploads WHERE name=?").get(name);
    if(!row || !(row.data instanceof Uint8Array))return new Response(null,{status:404});
    return new Response(new Uint8Array(row.data),{headers:{"Content-Type":"image/webp","X-Content-Type-Options":"nosniff","Cache-Control":"public,max-age=31536000,immutable"}});
  } finally {conn.close();}
}
`;

export const editorCss = `
.editor{margin:2rem auto;max-width:54rem;padding:1.5rem;background:#fff;color:#182921;font:1rem/1.6 system-ui}
.editor :is(details,label){display:block;margin:1rem 0}
.editor summary{cursor:pointer;padding:.7rem;background:#eef4ef}
.editor :is(input:not([type=checkbox]),textarea,select){display:block;width:100%;border:1px solid #aebdb7;border-radius:.5rem;padding:.6rem}
.editor button,.tenant-site button.store-action{padding:.65rem 1rem;margin:.3rem;border-radius:.5rem;background:#145340;color:white;cursor:pointer}
.editor button:disabled{opacity:.45}
`;
