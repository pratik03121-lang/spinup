import type { Site, Theme } from "../sites/types";
import { planFor, siteTechnology } from "../sites/plans";
import { blockers, content, media, revision } from "./content";
import { wordpressContent, wordpress, wordpressGuide, products } from "./wordpress";
import { react, reactGuide } from "./react";
import type { Files } from "./zip";

export async function generate(site: Site, theme: Theme, kind: string) {
  const version = revision(site,theme);
  if (!["source","guide","content","media"].includes(kind) || theme.exportEnabled === false ||
      blockers(site,theme).length || site.deployment?.readyRevision !== version) throw Error("Review required.");
  const wp = site.technology === "wordpress-acf";
  const snapshot = content(site,theme);
  const date = new Date().toISOString();
  const manifest = {
    version:1, website:site.business.name, package:planFor(site).tier, technology:siteTechnology(site),
    theme:theme.name, themeVersion:theme.version ?? theme.updatedAt, revision:version, date, kind,
    requirements:wp ? ["PHP 8.2+", "WordPress","ACF",...(site.plan==="pro"?["WooCommerce"]:[])] : ["Node 24", "Persistent SQLite storage"],
    validation:"Source reviewed. Deployment and transactions require independent verification."
  };
  const files:Files = {"manifest.json":JSON.stringify(manifest,null,2),"README.md":wp ? wordpressGuide : reactGuide};
  if (kind==="source" || kind==="content") {
    files["content.json"]=JSON.stringify(wp ? wordpressContent(snapshot) : snapshot,null,2);
    if (wp && site.plan==="pro") files["products.csv"]=products(snapshot);
  }
  if (kind==="source") Object.assign(files,wp ? wordpress(snapshot) : await react(site.plan!=="starter",site.plan==="pro"));
  if (kind==="source" || kind==="media") {
    for (const [name,bytes] of Object.entries(await media(snapshot,site.id))) files[(wp?"assets/":"public/")+name]=bytes;
  }
  if (kind==="source" && !wp && site.plan==="pro" && site.deployment?.merchant) {
    files[".env.example"]=String(files[".env.example"]).replace("SHOP_ORIGIN=","SHOP_ORIGIN="+new URL(site.deployment.merchant).origin);
  }
  const archive:Files={};
  for (const [name,bytes] of Object.entries(files)) archive[site.slug+"/"+name]=bytes;
  return {archive, manifest};
}
