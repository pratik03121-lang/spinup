"use server";

import { isClientAuthenticated } from "@/lib/client/auth";
import { isAdminAuthenticated } from "@/lib/admin/auth";
import { scan, ScanError } from "@/lib/audit/scan";

export async function scanWebsite(input: string) {
  if (!(await isAdminAuthenticated()) && !(await isClientAuthenticated())) {
    return { error: "Your session has expired. Sign in again to scan a website." };
  }
  if (typeof input !== "string" || !input.trim() || input.length > 1024) return { error: "Enter a website address." };
  try {
    return { report: await scan(input.trim()) };
  } catch (e) {
    return { error: e instanceof ScanError ? e.message : "Website unavailable. Check the address, TLS certificate or crawler access." };
  }
}
