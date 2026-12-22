import { headers } from "next/headers";
import { normaliseHost } from "@/lib/sites/store";
import type { Site } from "@/lib/sites/types";

export async function requestHostname(): Promise<string> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-host") || store.get("host") || "";
  return normaliseHost(forwarded.split(",")[0] ?? "");
}

export async function siteBasePath(site: Site): Promise<string> {
  const host = await requestHostname();
  if (!host) return `/sites/${site.slug}`;
  const onCustomDomain = site.domains.some(
    (domain) => normaliseHost(domain) === host,
  );
  return onCustomDomain ? "" : `/sites/${site.slug}`;
}
