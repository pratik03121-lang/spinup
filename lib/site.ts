const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

export const SITE_URL = (configuredUrl || "http://localhost:3000").replace(/\/+$/, "");

export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "SPINUP Locations";

export const SITE_DESCRIPTION =
  "A location-first hospitality platform. Accurate business information, structured data and maps built for local discovery.";

export const PLATFORM_EMAIL =
  process.env.NEXT_PUBLIC_PLATFORM_EMAIL?.trim() || "hello@spinup.example";

/** Demo records use reserved .example domains and sample content. */
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
