export type AnalyticsEvent =
  | "generate_lead"
  | "sign_up"
  | "catalog_click"
  | "contact_click"
  | "directions_click"
  | "call_click"
  | "reservation_click"
  | "menu_click"
  | "website_click"
  | "email_click"
  | "social_click"
  | "review_click"
  | "location_card_click"
  | "click_phone"
  | "click_directions"
  | "click_cta_primary"
  | "click_cta_secondary"
  | "click_catalog"
  | "click_social"
  | "click_review";

export type AnalyticsParams = Record<string, string | number | boolean | undefined>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: Record<string, unknown>[];
  }
}

export function trackEvent(event: AnalyticsEvent, params: AnalyticsParams = {}) {
  if (typeof window === "undefined") return;

  const payload = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined),
  );

  if (typeof window.gtag === "function") {
    window.gtag("event", event, payload);
    return;
  }

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...payload });
}
