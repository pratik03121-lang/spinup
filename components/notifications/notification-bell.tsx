"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import "./notifications.css";

type Item = {
  id: string;
  title: string;
  body: string;
  href: string;
  createdAt: string;
  readAt: string | null;
  severity: "info" | "success" | "warning" | "error";
};

type Summary = { unread: number; notifications: Item[] };

export function NotificationBell({
  scope,
  initial,
  viewAllHref,
}: {
  scope: "admin" | "client" | "employee";
  initial: Summary;
  viewAllHref: string;
}) {
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState<Summary>(initial);
  const [pending, startTransition] = useTransition();
  const rootRef = useRef<HTMLDivElement>(null);

  async function refresh() {
    try {
      const res = await fetch(`/api/notifications?scope=${encodeURIComponent(scope)}`, { cache: "no-store" });
      if (!res.ok) return;
      setSummary((await res.json()) as Summary);
    } catch {}
  }

  useEffect(() => {
    const onFocus = () => { void refresh(); };
    const onVis = () => { if (document.visibilityState === "visible") void refresh(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 30000);
    return () => { window.removeEventListener("focus", onFocus); document.removeEventListener("visibilitychange", onVis); window.clearInterval(timer); };
  }, [scope]);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  async function markRead(id: string) {
    startTransition(async () => {
      try {
        const res = await fetch("/api/notifications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scope, action: "read", id }) });
        if (res.ok) setSummary((await res.json()) as Summary);
      } catch {}
    });
  }

  async function markAllRead() {
    startTransition(async () => {
      try {
        const res = await fetch("/api/notifications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scope, action: "readAll" }) });
        if (res.ok) setSummary((await res.json()) as Summary);
      } catch {}
    });
  }

  function fmt(value: string) {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  return (
    <div className="ntf-root" ref={rootRef}>
      <button type="button" className="ntf-bell" aria-haspopup="dialog" aria-expanded={open} aria-label={`Notifications${summary.unread ? `, ${summary.unread} unread` : ""}`} onClick={() => { const next = !open; setOpen(next); if (next) void refresh(); }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3a5 5 0 00-5 5v2.6l-1.7 3.4A1 1 0 006.2 15h11.6a1 1 0 00.9-1.4L17 10.6V8a5 5 0 00-5-5Z" stroke="currentColor" strokeWidth="1.7"/><path d="M9 16a3 3 0 006 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
        {summary.unread > 0 ? <span className="ntf-badge">{summary.unread > 99 ? "99+" : summary.unread}</span> : null}
      </button>
      {open ? (
        <div className="ntf-panel" role="dialog" aria-label="Notifications">
          <div className="ntf-panel__head">
            <strong>Notifications</strong>
            <button type="button" className="ntf-link" onClick={() => void markAllRead()} disabled={pending || summary.unread === 0}>Mark all read</button>
          </div>
          <div className="ntf-list">
            {summary.notifications.length === 0 ? <p className="ntf-empty">No notifications yet.</p> : summary.notifications.map((item) => (
              <div key={item.id} className={`ntf-item${item.readAt ? "" : " is-unread"}`}>
                <Link href={item.href} className="ntf-item__main" onClick={() => { if (!item.readAt) void markRead(item.id); setOpen(false); }}>
                  <span className={`ntf-dot ntf-dot--${item.severity}`} aria-hidden="true" />
                  <span className="ntf-item__text">
                    <strong>{item.title}</strong>
                    <span>{item.body}</span>
                    <small>{fmt(item.createdAt)}</small>
                  </span>
                </Link>
                {!item.readAt ? <button type="button" className="ntf-mark" aria-label="Mark as read" onClick={() => void markRead(item.id)}>•</button> : null}
              </div>
            ))}
          </div>
          <div className="ntf-panel__foot">
            <Link href={viewAllHref} className="ntf-link" onClick={() => setOpen(false)}>Open workspace</Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
