"use client";

import { useActionState, useEffect, useState } from "react";
import { submitLead } from "@/app/sites/form-actions";
import type { FormSettings, LeadKind } from "@/lib/sites/forms";
import { trackEvent } from "@/lib/analytics";

type Props = { settings: FormSettings; slug: string; page: string; preview: boolean };

const ATTR_KEYS = ["utmSource", "utmMedium", "utmCampaign", "utmTerm", "utmContent", "gclid", "gbraid", "wbraid", "landingPath"] as const;
type AttrKey = (typeof ATTR_KEYS)[number];
const QUERY_MAP: Record<AttrKey, string> = {
  utmSource: "utm_source", utmMedium: "utm_medium", utmCampaign: "utm_campaign", utmTerm: "utm_term", utmContent: "utm_content",
  gclid: "gclid", gbraid: "gbraid", wbraid: "wbraid", landingPath: "landing_path",
};

function readAttribution(): Record<AttrKey, string> {
  const out = {} as Record<AttrKey, string>;
  for (const k of ATTR_KEYS) out[k] = "";
  if (typeof window === "undefined") return out;
  const params = new URLSearchParams(window.location.search);
  const stored = (() => { try { return JSON.parse(localStorage.getItem("spinup_attr") || "{}") as Record<string, string>; } catch { return {}; } })();
  for (const k of ATTR_KEYS) {
    const fromQuery = params.get(QUERY_MAP[k]) || "";
    out[k] = (fromQuery || stored[k] || (k === "landingPath" ? window.location.pathname : "")).slice(0, 500);
  }
  try { localStorage.setItem("spinup_attr", JSON.stringify(out)); } catch { /* ignore */ }
  return out;
}

function VisitorForm({ kind, settings: s, slug, page, preview }: Props & { kind: LeadKind }) {
  const contact = kind === "contact";
  const [values, setValues] = useState<Record<string, string>>({});
  const [attr, setAttr] = useState<Record<AttrKey, string> | null>(null);
  useEffect(() => { setAttr(readAttribution()); }, []);
  const [state, action, pending] = useActionState(async (previous: { ok: boolean; message: string }, data: FormData) => {
    if (preview) return { ok: true, message: "Preview only. No information was saved." };
    try {
      const result = await submitLead(slug, page, kind, previous, data);
      if (result.ok) {
        setValues({});
        trackEvent(contact ? "generate_lead" : "sign_up", {
          site_slug: slug, page_slug: page, page_path: typeof window !== "undefined" ? window.location.pathname : page,
          placement: `${kind}_form`, source: attr?.utmSource, medium: attr?.utmMedium, campaign: attr?.utmCampaign,
        });
      }
      return result;
    } catch { return { ok: false, message: "Unable to submit. Check your connection and retry." }; }
  }, { ok: false, message: "" });
  const field = (name: string) => ({
    name, value: values[name] ?? "", readOnly: pending,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues({ ...values, [name]: e.target.value }),
  });
  const heading = contact ? s.contactTitle : s.subscribeTitle;
  return <form className="t-lead" action={action} aria-label={heading} id={`${kind}-form`}>
    <h2 className="t-display">{heading}</h2>
    <p>{contact ? s.contactIntro : s.subscribeIntro}</p>
    {preview && <small>Preview only A� submissions are disabled.</small>}
    <input name="company_url" type="text" autoComplete="off" tabIndex={-1} hidden />
    {ATTR_KEYS.map((k) => <input key={k} type="hidden" name={k} value={attr?.[k] ?? ""} readOnly />)}
    {contact && <label>{s.nameLabel}<input {...field("name")} autoComplete="name" maxLength={100} required /></label>}
    <label>{s.emailLabel}<input {...field("email")} type="email" autoComplete="email" maxLength={254} required /></label>
    {contact && s.phone && <label>{s.phoneLabel}<input {...field("phone")} type="tel" autoComplete="tel" maxLength={40} /></label>}
    {contact ? <label>{s.messageLabel}<textarea {...field("message")} rows={4} maxLength={4000} required /></label>
      : <label className="t-consent"><input name="consent" type="checkbox" required value="yes" />{s.consent}</label>}
    {contact && <>
      <label>{s.serviceLabel}<input {...field("service")} maxLength={80} /></label>
      <label>{s.preferredDateLabel}<input {...field("preferredDate")} type="date" /></label>
      <label>{s.preferredTimeLabel}<input {...field("preferredTime")} type="time" /></label>
    </>}
    {s.privacyUrl && <a href={s.privacyUrl} target="_blank" rel="noopener noreferrer">Privacy policy �+-</a>}
    <button className="t-button t-button--primary" disabled={pending}>{pending ? "Sending�?�" : contact ? s.contactButton : s.subscribeButton}</button>
    <div role="status">{state.message}</div>
  </form>;
}

export function SiteForms(props: Props) {
  const { contact, subscribe } = props.settings;
  if (!contact && !subscribe) return null;
  return <div className="t-shell t-leads">
    {contact && <VisitorForm kind="contact" {...props} />}
    {subscribe && <VisitorForm kind="subscribe" {...props} />}
  </div>;
}
