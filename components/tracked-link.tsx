"use client";

import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react";
import { trackEvent, type AnalyticsEvent, type AnalyticsParams } from "@/lib/analytics";

type TrackedLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  event: AnalyticsEvent;
  eventParams?: AnalyticsParams;
  children: ReactNode;
};

export function TrackedLink({
  event,
  eventParams,
  onClick,
  children,
  href,
  target,
  rel,
  ...props
}: TrackedLinkProps) {
  const isExternal = typeof href === "string" && /^https?:\/\//.test(href);

  function handleClick(clickEvent: MouseEvent<HTMLAnchorElement>) {
    onClick?.(clickEvent);
    trackEvent(event, {
      link_url: href,
      link_text: typeof children === "string" ? children : undefined,
      ...eventParams,
    });
  }

  return (
    <a
      href={href}
      target={target ?? (isExternal ? "_blank" : undefined)}
      rel={rel ?? (isExternal ? "noopener noreferrer" : undefined)}
      onClick={handleClick}
      {...props}
    >
      {children}
    </a>
  );
}
