import {editor,editorCss,mediaRoute} from "./editor";
import {shop,storePage} from "./shop";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Files } from "./zip";

export const reactGuide = `# Standalone Next.js website

Install Node 24. Copy .env.example to .env.local. Set SITE_URL to the origin without a trailing slash.
Run npm install, npm run dev. For production run npm run build then npm start behind HTTPS.
Use a single Node server with a persistent private working directory. The SQLite database website.sqlite
is initialized on first request from content.json and stores published changes and inquiries.
Back up SQLite and public media before upgrading. Never expose the working directory via a static file server.
Ephemeral serverless hosts require a separate persistent storage adapter.

For CMS editions set CMS_PASSWORD to an independent random value generated with
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))".
Visit /cms to sign in. Use the labeled page and section controls to edit text, images, buttons, SEO,
navigation, business details and theme accent; add, duplicate, hide, reorder or remove sections.
Edit hero banner photos in the Hero section; the slideshow rotates every five seconds and has pause and navigation controls.
Use Advanced settings only for technical full-document edits. The editor validates the document before publishing.
Upload PNG, JPEG, WebP or AVIF files up to 5 MB before editing. The editor stores converted images
in SQLite. Choose the resulting path in the image field. Uploading reloads the editor, so save changes first.
Changing the password invalidates sessions. Configure rate limits at your HTTPS reverse proxy.
For Basic, edit the seed before installation. Read leads from the private leads table.
For store editions optionally set SHOP_ORIGIN to your HTTPS Shopify storefront origin.
Set SHOP_API_VERSION to a supported YYYY-MM release. Visit /online-shop to check the first
24 products and up to 12 variants per product. The cart creates a Shopify checkout using
the tokenless Storefront API. See https://shopify.dev/docs/api/storefront/latest for requirements.
The complete catalog, account pages and checkout are hosted by your merchant provider. Configure products,
inventory, tax, shipping, customer accounts, payments and receipts there. Test before going live.
Without a configured host there is no checkout. No merchant credentials are included.`;

const renderer = [
  "app/globals.css","app/sites/tenant.css","app/sites/form-actions.ts","tsconfig.json",
  "components/site/motion.css",
  ...["tenant-header","tenant-footer","tenant-sections","hero-carousel","social-links","section-frame","site-forms"].map(n=>"components/site/"+n+".tsx"),
  ...["brand","mobile-nav","tracked-link","icons","open-status","json-ld"].map(n=>"components/"+n+".tsx"),
  "lib/types.ts","lib/hours.ts","lib/analytics.ts",
  ...["types","schema","deployment","theme","plans","cta","industry","effects","design","labels","forms","jsonld","seo","page-seo"].map(n=>"lib/sites/"+n+".ts")
];

const store = `import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { siteSchema, themeSchema } from "./schema";
import type { Site, SitePage } from "./types";
import type { Lead } from "./forms";

export function db() {
  const db = new DatabaseSync(process.env.DB_PATH || "website.sqlite");
  db.exec("PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS uploads(name TEXT PRIMARY KEY, data BLOB NOT NULL); CREATE TABLE IF NOT EXISTS content(id INTEGER PRIMARY KEY, document TEXT NOT NULL); CREATE TABLE IF NOT EXISTS leads(entry TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INTEGER)");
  if (!db.prepare("SELECT id FROM content WHERE id=1").get()) db.prepare("INSERT OR IGNORE INTO content VALUES(1,?)").run(readFileSync("content.json","utf8"));
  return db;
}
export function parse(value:string) {
  const data = JSON.parse(value);
  return {site:siteSchema.parse(data.site),theme:themeSchema.parse(data.theme)};
}
export function load() {
  const conn = db();
  try { return parse(String(conn.prepare("SELECT document FROM content WHERE id=1").get()?.document)); }
  finally { conn.close(); }
}
export function getPublishedSiteBySlug(slug:string) {
  const {site} = load();
  return site.slug === slug && site.status === "published" ? site : null;
}
export function changeInbox(id:string, mutate:(entries:Lead[])=>Lead[]) {
  const conn=db();
  try {
    conn.exec("BEGIN IMMEDIATE");
    const rows=conn.prepare("SELECT entry FROM leads ORDER BY rowid DESC LIMIT 1000").all();
    const entries=rows.map(row=>JSON.parse(String(row.entry)) as Lead);
    const next=mutate(entries);
    if(next.length>entries.length) conn.prepare("INSERT INTO leads VALUES (?)").run(JSON.stringify(next[0]));
    conn.exec("COMMIT");
  } finally {conn.close();}
}
export function normaliseHost(host:string){return host.toLowerCase();}
export function siteBaseUrl(_site:Site){return process.env.SITE_URL || "http://localhost:3000";}
export function pagePath(page:SitePage){return page.slug==="home"?"/":"/"+page.slug;}
export function sitePageUrl(site:Site,page:SitePage){return siteBaseUrl(site)+pagePath(page);}
`;

const page = `import { notFound } from "next/navigation";
import { load } from "@/lib/sites/store";
import { SiteHeader } from "@/components/site/tenant-header";
import { SiteFooter } from "@/components/site/tenant-footer";
import { SiteSections, SiteUtilityBar } from "@/components/site/tenant-sections";
import { themeStyle } from "@/lib/sites/theme";
import { buildSiteMetadata } from "@/lib/sites/seo";
import { JsonLd } from "@/components/json-ld";
import { buildSiteBusinessJsonLd,buildSiteWebsiteJsonLd,buildWebPage,buildSiteFaqJsonLd,buildSiteBreadcrumbJsonLd } from "@/lib/sites/jsonld";
export const dynamic="force-dynamic";
type Props={params:Promise<{slug?:string[]}>};
async function resolve({params}:Props){
  const {slug=[]}=await params;
  const {site,theme}=load();
  const page=site.pages.find(p=>p.slug===(slug[0]||"home"));
  if(!page || slug.length>1 || site.status!=="published") notFound();
  return {site,theme,page};
}
export async function generateMetadata(props:Props){
  const {site,page}=await resolve(props);
  return {...buildSiteMetadata(site,page),icons:site.logo || undefined};
}
export default async function Website(props:Props){
  const {site,theme,page}=await resolve(props);
  const shop=site.plan==="pro" && process.env.SHOP_ORIGIN?.startsWith("https://") ? new URL(process.env.SHOP_ORIGIN).origin : "";
  const graphs=[buildSiteBusinessJsonLd(site),buildSiteWebsiteJsonLd(site),buildWebPage(site,page),buildSiteBreadcrumbJsonLd(site,page),buildSiteFaqJsonLd(site,page)];
  return <div className="tenant-site" style={themeStyle(theme)} data-layout={theme.tokens.layout} data-buttons={theme.tokens.buttonStyle} data-hero={theme.tokens.heroStyle}>
    {graphs.map((g,i)=>g && <JsonLd key={i} id={"schema-"+i} data={g}/>)}
    <SiteHeader site={site} basePath=""/>
    {shop && <nav aria-label="Store"><a href={shop+"/collections/all"}>Shop products</a> · {process.env.SHOP_API_VERSION && <a href="/online-shop">Shopping cart</a>} · <a href={shop+"/account"}>Orders and account</a></nav>}
    <main id="main"><article><SiteSections site={site} theme={theme} basePath="" pageSlug={page.slug}/></article></main>
    <SiteFooter site={site} basePath=""/><SiteUtilityBar site={site} basePath=""/>
  </div>;
}
`;

const cms = `import Fields from "./fields";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { db, load, parse } from "@/lib/sites/store";
export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false}};
const hash=(text:string)=>createHash("sha256").update(text).digest();
const secret=process.env.CMS_PASSWORD ?? "";
async function session(){
  const token=(await cookies()).get("editor")?.value;
  if(!token || secret.length<32) return false;
  const conn=db();
  try {return !!conn.prepare("SELECT 1 FROM sessions WHERE token=? AND expires>?").get(hash(token+secret).toString("hex"),Date.now());}
  finally {conn.close();}
}
async function login(data:FormData){
  "use server";
  if(secret.length<32 || !timingSafeEqual(hash(secret),hash(String(data.get("password"))))) redirect("/cms?error=auth");
  const token=randomBytes(32).toString("hex");
  const conn=db();
  try {
    conn.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
    conn.prepare("INSERT INTO sessions VALUES (?,?)").run(hash(token+secret).toString("hex"),Date.now()+3600000);
  } finally {conn.close();}
  (await cookies()).set("editor",token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",maxAge:3600,path:"/cms"});
  redirect("/cms");
}
async function logout(){
  "use server";
  const jar=await cookies();
  const conn=db();
  try {conn.prepare("DELETE FROM sessions WHERE token=?").run(hash((jar.get("editor")?.value||"")+secret).toString("hex"));}
  finally {conn.close();}
  jar.set("editor","",{maxAge:0,path:"/cms"});
  redirect("/cms");
}
async function upload(data:FormData){
  "use server";
  if(!await session()) redirect("/cms");
  const file=data.get("media");
  if(!(file instanceof File) || file.size>5*1024*1024) redirect("/cms?error=upload");
  try {
    const bytes=Buffer.from(await file.arrayBuffer());
    const image=sharp(bytes,{limitInputPixels:25000000});
    if(!["png","jpeg","webp","avif","heif"].includes((await image.metadata()).format||""))throw Error();
    const output=await image.rotate().resize({width:2000,withoutEnlargement:true}).webp().toBuffer();
    const conn=db();
    try {conn.prepare("INSERT INTO uploads VALUES (?,?)").run(randomUUID()+".webp",output);}
    finally {conn.close();}
  }catch{redirect("/cms?error=upload");}
  redirect("/cms");
}
async function publish(data:FormData){
  "use server";
  if(!await session()) redirect("/cms");
  try {
    const next=parse(String(data.get("document")));
    if(next.site.status!=="published" || next.site.pages.some(p=>["cms","online-shop"].includes(p.slug))) throw Error();
    const conn=db();
    try {conn.prepare("UPDATE content SET document=? WHERE id=1").run(JSON.stringify(next));}
    finally {conn.close();}
  } catch {redirect("/cms?error=content");}
  redirect("/cms?saved=1");
}
export default async function Editor({searchParams}:{searchParams:Promise<{error?:string;saved?:string}>}){
  const q=await searchParams;
  if(!await session()) return <form action={login}><h1>Website editor</h1>{q.error && <p>Check credentials and server configuration.</p>}<label>Password <input name="password" type="password" required/></label><button>Sign in</button></form>;
  const conn=db();
  const media=conn.prepare("SELECT name FROM uploads ORDER BY rowid DESC").all().map(r=>"/uploads/"+r.name);
  const leads=conn.prepare("SELECT entry FROM leads ORDER BY rowid DESC LIMIT 50").all();
  conn.close();
  return <main className="editor"><h1>Website content</h1><form action={logout}><button>Sign out</button></form>
    <p>Manage pages, sections, navigation, SEO and business information. Publishing replaces the live document.</p>
    <details><summary>Upload media before editing</summary>
      <form action={upload}><input aria-label="Upload raster image" name="media" type="file" required accept="image/png,image/jpeg,image/webp,image/avif"/><button>Upload image</button></form>
      {media.map(src=><p key={src}><img loading="lazy" width={90} src={src} alt=""/> {src}</p>)}
    </details>
    <form action={publish}>{q.error && <p>Invalid document. Review your fields.</p>}{q.saved && <p>Published.</p>}
      <Fields initial={load()} media={media}/>
      <button>Validate and publish</button>
    </form><h2>Recent inquiries</h2>{leads.map((r,i)=><p key={i}>{String(r.entry)}</p>)}</main>;
}
`;

export async function react(cmsEnabled:boolean, commerce=false): Promise<Files> {
  const files: Files={
    "package.json":JSON.stringify({name:"independent-site",private:true,engines:{node:">=24"},scripts:{dev:"next dev",build:"next build",start:"next start"},dependencies:{next:"16.5.1",react:"19.3.1","react-dom":"19.3.1",zod:"4.6.7"},devDependencies:{"@types/node":"^24","@types/react":"^19","@types/react-dom":"^19",typescript:"^5.9"}},null,2),
    ".env.example":"SITE_URL=http://localhost:3000\nDB_PATH=website.sqlite\nCMS_PASSWORD=\nSHOP_ORIGIN=\nSHOP_API_VERSION=\n",
    ".gitignore":"node_modules/\n.next/\n.env*\n!.env.example\n*.sqlite*\n",
    "lib/sites/store.ts":store,
    "lib/site.ts":'export const SITE_NAME="Website", IS_DEMO=false;',
    "app/layout.tsx":'import "./globals.css"; import "./sites/tenant.css"; export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body style={{"--font-display":"Georgia","--font-sans":"system-ui"} as React.CSSProperties}>{children}</body></html>}',
    "app/[[...slug]]/page.tsx":page,
    "app/sitemap.ts":'import {load,sitePageUrl} from "@/lib/sites/store"; export const dynamic="force-dynamic";export default function sitemap(){const {site}=load();return site.pages.filter(p=>!p.seo?.noIndex).map(p=>({url:sitePageUrl(site,p)}))}',
    "app/robots.ts":'export default function robots(){return {rules:{userAgent:"*",allow:"/",disallow:"/cms"},sitemap:(process.env.SITE_URL||"http://localhost:3000")+"/sitemap.xml"}}',
  };
  if (commerce) {
    files["app/online-shop/page.tsx"]=storePage;
    files["app/online-shop/store.tsx"]=shop;
  }
  if (cmsEnabled) {
    files["app/cms/page.tsx"]=cms;
    files["app/cms/fields.tsx"]=editor;
    files["app/uploads/[name]/route.ts"]=mediaRoute;
    files["next.config.mjs"]="export default {experimental:{serverActions:{bodySizeLimit:'6mb'}}};";
    const pkg=JSON.parse(String(files["package.json"]));
    pkg.dependencies.sharp="^0.34.5";
    files["package.json"]=JSON.stringify(pkg,null,2);
  }
  for (const name of renderer) {
    let source = await readFile(path.join(/*turbopackIgnore: true*/ process.cwd(),name),"utf8");
    if (name==="app/sites/form-actions.ts") source=source.replace("findSiteByDomain, ","")
      .replace(/import .*requestHostname.*|const mapped = .*|\(mapped && mapped.id !== site.id\) \|\| /g,"");
    files[name]=name==="app/globals.css" && cmsEnabled ? source+editorCss : source;
  }
  return files;
}
