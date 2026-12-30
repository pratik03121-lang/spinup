"use client";

import type { AuditEntry } from "@/lib/sites/audit-log";

function csvCell(value: string): string {
  const safe = /^\s*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function AuditTable({ entries }: { entries: AuditEntry[] }) {
  function download() {
    const columns: (keyof AuditEntry)[] = ["at", "actorType", "actorId", "action", "entityType", "entityId", "summary"];
    const csv = [
      columns.map((c) => csvCell(c)).join(","),
      ...entries.map((row) => columns.map((key) => csvCell(String(row[key] ?? ""))).join(",")),
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    a.download = "audit-log.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <div>
      <div className="admin-actions" style={{ marginBottom: "0.75rem" }}>
        <button type="button" className="admin-button" disabled={!entries.length} onClick={download}>Export CSV</button>
      </div>
      {!entries.length ? <p>No audit entries match.</p> : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Date (UTC)</th><th>Actor</th><th>Action</th><th>Entity</th><th>Summary</th></tr></thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.at.replace("T", " ").slice(0, 16)}</td>
                  <td>{entry.actorType}{entry.actorId && entry.actorId !== "master-admin" ? ` · ${entry.actorId}` : ""}</td>
                  <td><span className="admin-mono">{entry.action}</span></td>
                  <td>{entry.entityType} · {entry.entityId}</td>
                  <td>{entry.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
