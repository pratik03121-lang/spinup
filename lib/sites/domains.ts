import { randomBytes } from "node:crypto";
import { normaliseHost } from "./store";

/** Verification lifecycle per mapped hostname. Absent meta = legacy mapping. */
export type DomainStatus = "pending" | "verifying" | "verified" | "error";

export type DomainMeta = {
  status: DomainStatus;
  token?: string;
  lastCheckedAt?: string;
  error?: string;
};

export type DomainMetaMap = Record<string, DomainMeta>;

/** Storage key for meta: normalised host (lowercase, no www/port). */
export function domainKey(host: string): string {
  return normaliseHost(host);
}

export function metaFor(meta: DomainMetaMap | undefined, host: string): DomainMeta | undefined {
  return meta?.[domainKey(host)];
}

export function generateVerificationToken(): string {
  return `spinup-${randomBytes(16).toString("hex")}`;
}

export type DnsRecord = { type: "TXT" | "CNAME" | "A"; name: string; value: string; note?: string };

/** Records the owner must publish. TXT proves control; CNAME/A point the host at the platform (hosting provider target). */
export function domainRecords(host: string, token: string): DnsRecord[] {
  const clean = domainKey(host);
  return [
    {
      type: "TXT",
      name: `_spinup-challenge.${clean}`,
      value: token,
      note: "Proves you control this domain. Keep it in place.",
    },
    {
      type: "CNAME",
      name: "www",
      value: "<your-host-cname-target>",
      note: "Replace with the target shown in your hosting provider's domain settings for this project.",
    },
    {
      type: "A",
      name: "@ (apex)",
      value: "<your-host-apex-ip>",
      note: "Replace with the apex address from your hosting provider, then attach the domain in the host dashboard so HTTPS is issued.",
    },
  ];
}
