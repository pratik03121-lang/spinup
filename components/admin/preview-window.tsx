"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function PreviewWindow({ id, themes }: { id: string; themes: { id: string; name: string }[] }) {
  const router = useRouter();
  const employee = usePathname().startsWith("/employee/");
  const prefix = employee ? "/employee/preview" : "/admin/preview";
  const viewport = Number(useSearchParams().get("width"));
  const [width, setWidth] = useState([390, 768].includes(viewport) ? viewport : 0);
  const [replay, setReplay] = useState(0);
  const index = themes.findIndex(t => t.id === id);
  function show(next: string) {
    router.replace(`${prefix}/${encodeURIComponent(next)}${width ? `?width=${width}` : ""}`);
  }
  return <main className="sample-window">
    <div className="sample-toolbar">
      <Link href={employee?"/employee/demos":"/admin/themes"} className="admin-button admin-button--small">← Themes</Link>
      <div className="sample-picker">
        <button aria-label="Previous theme" onClick={() => show(themes[(index + themes.length - 1) % themes.length].id)}>‹</button>
        <select aria-label="Preview theme" value={id} onChange={e => show(e.target.value)}>
          {themes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <button aria-label="Next theme" onClick={() => show(themes[(index + 1) % themes.length].id)}>›</button>
      </div>
      <span className="sample-badge">Demo content</span>
      <div className="sample-sizes">
        {[["Full", 0], ["Tablet", 768], ["Mobile", 390]].map(([name, size]) =>
          <button key={name} aria-pressed={width === size} onClick={() => setWidth(Number(size))}>{name}</button>)}
        <button onClick={() => setReplay(n => n + 1)} aria-label="Restart preview" title="Restart preview">↻</button>
      </div>
      {!employee && <Link className="admin-button admin-button--small" href={`/admin/themes/${id}`}>Edit</Link>}
      {!employee && <Link className="admin-button admin-button--small admin-button--primary" href={`/admin/sites/new?theme=${id}`}>Use design</Link>}
    </div>
    <iframe key={`${id}-${replay}`} className="sample-frame" style={{ width: width || "100%" }}
      title={`${themes[index].name} sample website`} src={`${prefix}/${encodeURIComponent(id)}/site`} />
  </main>;
}

export function SampleLinks({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState(false);
  return <div onClickCapture={e => {
    const link = (e.target as Element).closest("a");
    if (!link || link.origin === location.origin) return;
    e.preventDefault();
    e.stopPropagation();
    setNotice(true);
  }}>
    {children}
    {notice && <div className="sample-notice" role="status">
      Sample business · calls and external links are disabled.
      <button onClick={() => setNotice(false)} aria-label="Dismiss sample message">×</button>
    </div>}
  </div>;
}
