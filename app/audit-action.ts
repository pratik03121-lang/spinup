"use server";

import { isClientAuthenticated } from "@/lib/client/auth";
import { isAdminAuthenticated } from "@/lib/admin/auth";
import { isEmployeeAuthenticated } from "@/lib/employee/auth";
import { scanBatch, ScanError } from "@/lib/audit/scan";
import type { Task } from "@/lib/audit/report";
import { readSites, sitePreviewPath } from "@/lib/sites/store";
import { SITE_URL } from "@/lib/site";
import { headers } from "next/headers";
import { z } from "zod";

const batch = z.array(z.object({url:z.string().trim().min(1).max(1024),sitemap:z.boolean().optional()})).min(1).max(5);

export async function scanWebsite(input: Task[], first: boolean) {
  if (
    !(await isAdminAuthenticated()) &&
    !(await isClientAuthenticated()) &&
    !(await isEmployeeAuthenticated())
  ) {
    return { error: "Your session has expired. Sign in again to scan a website." };
  }
  const parsed = batch.safeParse(input);
  if (!parsed.success || typeof first !== "boolean") return { error: "Invalid website address." };
  try {
    const report = await scanBatch(parsed.data,first);
    // The directory's sitemap excludes the separately hosted, published business pages.
    const home = new URL(report.details[0]?.url ?? report.start);
    const hosts = [(await headers()).get("host")?.split(":")[0],process.env.VERCEL_PROJECT_PRODUCTION_URL,process.env.VERCEL_URL,new URL(SITE_URL).hostname];
    if (first && home.pathname === "/" && hosts.includes(home.hostname)) {
      for (const site of await readSites()) if (site.status === "published")
        for (const page of site.pages) report.links.push({url:new URL(sitePreviewPath(site,page),home).href});
    }
    return { report };
  } catch (e) {
    return { error: e instanceof ScanError ? e.message : "Website unavailable. Check the address, TLS certificate or crawler access." };
  }
}
