export const editor = `"use client";
import {useState} from "react";
import type {SectionType,Site,SiteImage,SitePage,SiteSection,Theme} from "@/lib/sites/types";

type Document={site:Site;theme:Theme};
const types:SectionType[]=["hero","text","gallery","menu","hours","location","faq","cta","contact","reviews"];
const labels:Record<SectionType,string>={hero:"Hero",text:"Text and image",gallery:"Gallery",menu:"Menu or services",hours:"Opening hours",location:"Location",faq:"FAQs",cta:"Call to action",contact:"Contact",reviews:"Reviews"};

export default function Fields({initial,media}:{initial:Document;media:string[]}) {
  const [source,setSource]=useState(JSON.stringify(initial,null,2));
  const [pageId,setPageId]=useState(initial.site.pages[0]?.id ?? "");
  const [newType,setNewType]=useState<SectionType>("text");
  let doc:Document;
  try {
    const parsed=JSON.parse(source) as Document;
    if(!parsed.site?.business || !parsed.theme?.tokens || !Array.isArray(parsed.site.pages) || !parsed.site.pages.length ||
      parsed.site.pages.some(p=>!Array.isArray(p?.sections) || p.sections.some(s=>!s || !types.includes(s.type)))) throw Error();
    doc=parsed;
  } catch {
    return <><input type="hidden" name="document" value={source}/><p role="alert">The document has invalid JSON or page data. Correct it in Advanced settings to continue.</p>
      <details open><summary>Advanced settings</summary><textarea aria-label="Website document" rows={24} value={source} onChange={e=>setSource(e.target.value)}/></details></>;
  }
  const page=doc.site.pages.find(p=>p.id===pageId) ?? doc.site.pages[0];
  const update=(change:(draft:Document)=>void)=>{
    const next=structuredClone(doc);
    change(next);
    setSource(JSON.stringify(next,null,2));
  };
  const updatePage=(patch:Partial<SitePage>)=>update(draft=>{
    draft.site.pages=draft.site.pages.map(item=>item.id===page.id?{...item,...patch}:item);
  });
  const updateSection=(index:number,patch:Partial<SiteSection>)=>updatePage({
    sections:page.sections.map((section,position)=>position===index?{...section,...patch}:section)
  });
  const input=(label:string,value:string,onChange:(value:string)=>void,list?:string)=><label className="editor__field">{label}
    <input list={list} value={value} onChange={e=>onChange(e.target.value)}/></label>;
  const defaultHeroSlides=(section:SiteSection):SiteImage[]=>{
    const cover=section.image||doc.theme.tokens.heroImage||doc.site.business.primaryImage;
    const coverAlt=section.imageAlt||(section.image?doc.site.business.primaryImageAlt:doc.theme.tokens.heroAlt||doc.site.business.primaryImageAlt);
    return [{id:"hero-cover-"+section.id,src:cover,alt:coverAlt||"",caption:""},
      ...doc.site.business.images.filter(image=>image.src!==cover).slice(0,4)];
  };
  const moveSection=(index:number,direction:-1|1)=>{
    const target=index+direction;
    if(target<0 || target>=page.sections.length)return;
    const sections=[...page.sections];
    [sections[index],sections[target]]=[sections[target],sections[index]];
    updatePage({sections});
  };
  const duplicatePage=()=>{
    const copy=structuredClone(page);
    copy.id=crypto.randomUUID();
    copy.title="New page";
    copy.slug="page-"+copy.id.slice(0,8);
    copy.seoTitle="";
    copy.seoDescription="";
    copy.showInNav=false;
    copy.seo={noIndex:true};
    update(draft=>draft.site.pages.push(copy));
    setPageId(copy.id);
  };
  const removePage=()=>{
    if(page.slug==="home" || !confirm("Remove this page?"))return;
    const nextPage=doc.site.pages.find(item=>item.id!==page.id);
    if(!nextPage)return;
    update(draft=>{draft.site.pages=draft.site.pages.filter(item=>item.id!==page.id)});
    setPageId(nextPage.id);
  };
  const addSection=(type:SectionType)=>{
    const section:SiteSection={id:crypto.randomUUID(),type,title:"New section",body:["Add your content here."]};
    updatePage({sections:[...page.sections,section]});
  };
  return <>
    <input type="hidden" name="document" value={source}/>
    <datalist id="assets">{media.map(path=><option value={path} key={path}/>)}</datalist>
    <details className="editor__panel"><summary>Business and branding</summary>
      {input("Business name",doc.site.business.name,value=>update(draft=>{draft.site.business.name=value}))}
      {input("Tagline",doc.site.business.tagline,value=>update(draft=>{draft.site.business.tagline=value}))}
      {input("Short description",doc.site.business.shortDescription,value=>update(draft=>{draft.site.business.shortDescription=value}))}
      {input("Logo image path",doc.site.logo||"",value=>update(draft=>{draft.site.logo=value}),"assets")}
      {input("Accent colour",doc.theme.tokens.accent,value=>update(draft=>{draft.theme.tokens.accent=value}))}
      {input("Footer text",doc.site.footerText||"",value=>update(draft=>{draft.site.footerText=value}))}
    </details>
    <section className="editor__panel" aria-labelledby="page-editor-heading">
      <div className="editor__toolbar"><h2 id="page-editor-heading">Pages</h2>
        <label className="editor__field">Choose a page
          <select value={page.id} onChange={e=>setPageId(e.target.value)}>{doc.site.pages.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select>
        </label>
        <button type="button" onClick={duplicatePage}>Duplicate page</button>
        {page.slug!=="home" && <button type="button" onClick={removePage}>Delete page</button>}
        <a href={page.slug==="home"?"/":"/"+page.slug} target="_blank" rel="noreferrer">Preview published page ↗</a>
      </div>
      {input("Page title",page.title,value=>updatePage({title:value}))}
      {page.slug!=="home" && input("Page URL slug",page.slug,value=>updatePage({slug:value}))}
      <label className="editor__check"><input type="checkbox" checked={page.showInNav} onChange={e=>updatePage({showInNav:e.target.checked})}/> Show in navigation</label>
      <div className="editor__grid">
        {input("SEO title",page.seoTitle,value=>updatePage({seoTitle:value}))}
        {input("Search description",page.seoDescription,value=>updatePage({seoDescription:value}))}
      </div>
    </section>
    <section className="editor__panel" aria-labelledby="section-editor-heading">
      <div className="editor__toolbar"><div><h2 id="section-editor-heading">Page sections</h2><p>Change content, choose a block type, reorder sections or hide them.</p></div></div>
      {page.sections.map((section,index)=><details className="editor__section" key={section.id}>
        <summary><span>Section {index+1}</span><strong>{labels[section.type]} · {section.title||"Untitled"}</strong>{section.hidden&&<span>Hidden</span>}</summary>
        <div className="editor__section-body">
          <div className="editor__grid">
            <label className="editor__field">Section type
              <select value={section.type} onChange={e=>updateSection(index,{type:e.target.value as SectionType})}>
                {types.map(type=><option key={type} value={type}>{labels[type]}</option>)}
              </select>
            </label>
            {input("Eyebrow",section.eyebrow||"",value=>updateSection(index,{eyebrow:value}))}
            {input("Heading",section.title||"",value=>updateSection(index,{title:value}))}
            {input("Emphasised line",section.emphasis||"",value=>updateSection(index,{emphasis:value}))}
          </div>
          <label className="editor__field">Text (one paragraph per line)
            <textarea rows={4} value={(section.body||[]).join("\\n")} onChange={e=>updateSection(index,{body:e.target.value.split("\\n")})}/>
          </label>
          {["hero","text","cta"].includes(section.type) && <>
            {input("Image path",section.image||"",value=>updateSection(index,{image:value}),"assets")}
            {section.image&&<img className="editor__image-preview" src={section.image} alt={section.imageAlt||""}/>}
            {input("Image alternative text",section.imageAlt||"",value=>updateSection(index,{imageAlt:value}))}
          </>}
          {section.type==="hero" && <fieldset className="editor__slides">
            <legend>Rotating banner photos</legend>
            <p>Add two or more images. The banner changes every 5 seconds; use the arrows to arrange them.</p>
            {(section.items?.length?section.items:defaultHeroSlides(section)).map((slide,slideIndex)=>{
              const slides=section.items?.length?section.items:defaultHeroSlides(section);
              const updateSlides=(next:SiteImage[])=>updateSection(index,{items:next});
              return <div className="editor__slide" key={slide.id}>
                {input("Slide "+(slideIndex+1)+" image path",slide.src,value=>updateSlides(slides.map((item,position)=>position===slideIndex?{...item,src:value}:item)),"assets")}
                {slide.src&&<img className="editor__image-preview" src={slide.src} alt=""/>}
                {input("Slide "+(slideIndex+1)+" alt text",slide.alt,value=>updateSlides(slides.map((item,position)=>position===slideIndex?{...item,alt:value}:item)))}
                <div className="editor__toolbar">
                  <button type="button" disabled={slideIndex===0} onClick={()=>{
                    const next=[...slides];[next[slideIndex-1],next[slideIndex]]=[next[slideIndex],next[slideIndex-1]];updateSlides(next);
                  }}>Move up</button>
                  <button type="button" disabled={slideIndex===slides.length-1} onClick={()=>{
                    const next=[...slides];[next[slideIndex+1],next[slideIndex]]=[next[slideIndex],next[slideIndex+1]];updateSlides(next);
                  }}>Move down</button>
                  <button type="button" onClick={()=>updateSlides(slides.filter((_,position)=>position!==slideIndex))}>Remove image</button>
                </div>
              </div>;
            })}
            <button type="button" onClick={()=>{
              const slides=section.items?.length?section.items:defaultHeroSlides(section);
              const src=media.find(path=>!slides.some(slide=>slide.src===path))||slides[0]?.src||doc.site.business.primaryImage;
              updateSection(index,{items:[...slides,{id:crypto.randomUUID(),src,alt:"",caption:""}]});
            }}>Add banner image</button>
          </fieldset>}
          {section.type==="gallery" && <label className="editor__field">Gallery image paths (one per line)
            <textarea rows={4} value={(section.items||[]).map(item=>item.src).join("\\n")} onChange={e=>{
              const paths=e.target.value.split("\\n").filter(Boolean);
              updateSection(index,{items:paths.map((src,itemIndex)=>({
                id:section.items?.[itemIndex]?.id||"image-"+(itemIndex+1),src,
                alt:section.items?.[itemIndex]?.alt||"",caption:section.items?.[itemIndex]?.caption||""
              }))});
            }}/>
          </label>}
          {["hero","text","cta"].includes(section.type) && <div className="editor__grid">
            {input("Button label",section.primaryLabel||"",value=>updateSection(index,{primaryLabel:value}))}
            {input("Button link",section.primaryHref||"",value=>updateSection(index,{primaryHref:value}))}
            {input("Second button label",section.secondaryLabel||"",value=>updateSection(index,{secondaryLabel:value}))}
            {input("Second button link",section.secondaryHref||"",value=>updateSection(index,{secondaryHref:value}))}
          </div>}
          {section.type==="menu" && input("Section note",section.note||"",value=>updateSection(index,{note:value}))}
          <div className="editor__toolbar">
            <button type="button" disabled={index===0} onClick={()=>moveSection(index,-1)}>Move up</button>
            <button type="button" disabled={index===page.sections.length-1} onClick={()=>moveSection(index,1)}>Move down</button>
            <button type="button" onClick={()=>{
              const copy=structuredClone(section);
              copy.id=crypto.randomUUID();
              const sections=[...page.sections];
              sections.splice(index+1,0,copy);
              updatePage({sections});
            }}>Duplicate section</button>
            <button type="button" onClick={()=>updateSection(index,{hidden:!section.hidden})}>{section.hidden?"Show section":"Hide section"}</button>
            <button type="button" disabled={page.sections.length<=1} onClick={()=>{
              if(confirm("Remove this section?"))updatePage({sections:page.sections.filter((_,position)=>position!==index)});
            }}>Remove section</button>
          </div>
        </div>
      </details>)}
      <div className="editor__toolbar">
        <label className="editor__field">Add a section
          <select value={newType} onChange={e=>setNewType(e.target.value as SectionType)}>{types.map(type=><option key={type} value={type}>{labels[type]}</option>)}</select>
        </label>
        <button type="button" onClick={()=>addSection(newType)}>Add section</button>
      </div>
    </section>
    <details className="editor__panel"><summary>Advanced settings and full document</summary>
      <p>For technical edits only. Invalid JSON must be corrected before you can publish.</p>
      <textarea aria-label="Website document" rows={24} value={source} onChange={e=>setSource(e.target.value)}/>
    </details>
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
.editor{margin:2rem auto;max-width:60rem;padding:clamp(1rem,4vw,2.5rem);background:#fff;color:#182921;font:1rem/1.6 system-ui}
.editor :is(details,label){display:block;margin:1rem 0}
.editor summary{cursor:pointer;padding:.85rem 1rem;background:#eef4ef;border-radius:.5rem;font-weight:650}
.editor__panel{padding:1rem;margin:1.25rem 0;border:1px solid #d5e0da;border-radius:.75rem}
.editor__toolbar{display:flex;align-items:center;gap:.65rem;flex-wrap:wrap;margin:.75rem 0}
.editor__toolbar h2,.editor__toolbar p{margin:.2rem 0}
.editor__field{display:block;flex:1 1 16rem;font-weight:600}
.editor__field input,.editor__field textarea,.editor__field select,.editor>textarea,.editor textarea{display:block;width:100%;margin-top:.35rem;border:1px solid #aebdb7;border-radius:.5rem;padding:.7rem;font:inherit}
.editor__grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:.8rem}
.editor__check{display:flex!important;align-items:center;gap:.5rem}
.editor__section{margin:1rem 0;border:1px solid #d5e0da;border-radius:.65rem;overflow:hidden}
.editor__section>summary{display:flex;gap:.75rem;align-items:center;flex-wrap:wrap}
.editor__section>summary strong{flex:1}
.editor__section-body{padding:1rem}
.editor__image-preview{display:block;max-width:min(100%,24rem);max-height:14rem;object-fit:cover;border-radius:.5rem}
.editor__slides{min-width:0;margin:1rem 0;padding:1rem;border:1px solid #d5e0da;border-radius:.65rem}
.editor__slide{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:.5rem;margin:1rem 0;padding:1rem;background:#f6f8f6;border-radius:.5rem}
.editor button,.tenant-site button.store-action{padding:.7rem 1rem;border:0;border-radius:.5rem;background:#145340;color:white;cursor:pointer;font:inherit}
.editor button:disabled{opacity:.45;cursor:not-allowed}
.editor a{color:#145340}
@media(max-width:600px){.editor__toolbar{align-items:stretch}.editor__toolbar>*{max-width:100%}}
`;
