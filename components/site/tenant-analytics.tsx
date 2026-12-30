"use client";

import { useEffect } from "react";
import { trackEvent, type AnalyticsEvent } from "@/lib/analytics";

type Props = { siteId: string; siteSlug: string; plan?: string; technology?: string };

function eventFromLink(a: HTMLAnchorElement): AnalyticsEvent | null {
  const explicit = a.dataset.trackEvent as AnalyticsEvent | undefined;
  if (explicit) return explicit;
  const href = a.getAttribute("href") || "";
  if (href.startsWith("tel:")) return "click_phone";
  if (/google\.com\/maps|maps\.apple\.com|apple\.com\/maps|\/directions/.test(href) || a.dataset.trackKind === "directions") return "click_directions";
  if (a.dataset.trackKind === "cta-primary") return "click_cta_primary";
  if (a.dataset.trackKind === "cta-secondary") return "click_cta_secondary";
  return null;
}

export function TenantAnalytics({ siteId, siteSlug, plan, technology }: Props) {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("a") : null;
      if (!(target instanceof HTMLAnchorElement)) return;
      const name = eventFromLink(target);
      if (!name) return;
      trackEvent(name, {
        site_id: siteId,
        site_slug: siteSlug,
        page_path: window.location.pathname,
        placement: target.dataset.trackPlacement || "tenant",
        label: (target.dataset.trackLabel || target.textContent || "").trim().slice(0, 120),
        plan,
        technology,
      });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [siteId, siteSlug, plan, technology]);
  return null;
}
