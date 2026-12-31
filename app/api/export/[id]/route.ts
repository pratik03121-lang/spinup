import { isAdminAuthenticated } from "@/lib/admin/auth";
import { getClientSession } from "@/lib/client/auth";
import { getSite, getTheme, updateSite } from "@/lib/sites/store";
import { generate } from "@/lib/export/service";
import { revision } from "@/lib/export/content";
import { zip } from "@/lib/export/zip";
import { Readable } from "node:stream";
import { emitEvent } from "@/lib/notifications/emit";

export const runtime="nodejs";

export async function POST(request:Request, {params}:{params:Promise<{id:string}>}) {
  const forbidden = () => new Response("Download unavailable.",{status:403});
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  const protocol = new URL(request.url).protocol;
  if (!host || origin !== protocol+"//"+host || (request.headers.has("sec-fetch-site") &&
      request.headers.get("sec-fetch-site") !== "same-origin")) return forbidden();
  const {id} = await params;
  const admin = await isAdminAuthenticated();
  const client = admin ? null : await getClientSession();
  if (!admin && client?.siteId !== id) return forbidden();
  const site = await getSite(id);
  if (!site || site.id !== id || (!admin && !site.deployment?.clientDownload)) return forbidden();
  const kind = new URLSearchParams(await request.text()).get("kind") ?? "";
  if (!admin && kind !== "source") return forbidden();
  const theme = await getTheme(site.themeId);
  if (!theme) return forbidden();
  try {
    const {archive,manifest} = await generate(site,theme,kind);
    const chunks = [...zip(archive)];
    await updateSite(id,current=>{
      if (current.deployment?.readyRevision !== manifest.revision || revision(current,theme)!==manifest.revision ||
          (!admin && !current.deployment.clientDownload)) throw Error("Review changed.");
      return {...current,exports:[{date:manifest.date,kind,revision:manifest.revision},...(current.exports ?? [])].slice(0,50)};
    });
    await emitEvent({
      type: "export.generated",
      stage: "generated",
      siteId: site.id,
      entityType: "export",
      entityId: site.id,
      title: "Export generated",
      body: `${site.business.name}: ${kind} export was generated.`,
      severity: "success",
      actorType: admin ? "admin" : "client",
      actorId: admin ? "master-admin" : (client?.id ?? null),
      hrefs: { admin: `/admin/sites/${site.id}?tab=deploy`, client: "/client" },
      includeClient: true,
      dedupeKey: `export:${site.id}:${manifest.revision}:${kind}:${admin ? "admin" : "client"}`,
    });
    return new Response(Readable.toWeb(Readable.from(chunks)) as ReadableStream, {headers:{
      "Content-Type":"application/zip","Cache-Control":"private, no-store",
      "Content-Disposition":'attachment; filename="'+site.slug+'-'+manifest.package+'-'+manifest.technology+'-'+kind+'.zip"',
    }});
  } catch {
    return new Response("Unable to generate. Check source approval, local assets and storage.",{status:409});
  }
}
