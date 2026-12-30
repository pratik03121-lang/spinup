import { AuditTable } from "@/components/admin/audit-table";
import { listAudit } from "@/lib/sites/audit-log";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit log" };

export default async function AdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<{ entityType?: string | string[]; q?: string | string[] }>;
}) {
  const query = await searchParams;
  const entityType = Array.isArray(query.entityType) ? query.entityType[0] : query.entityType;
  const q = Array.isArray(query.q) ? query.q[0] : query.q;
  const all = await listAudit({ limit: 1000 });
  const entityTypes = Array.from(new Set(all.map((e) => e.entityType))).sort();
  const entries = await listAudit({ entityType: entityType || undefined, q: q || undefined, limit: 300 });

  return (
    <div className="admin-page">
      <header className="admin-page__head">
        <div>
          <p className="admin-eyebrow">Agency operations</p>
          <h1 className="admin-title">Audit log</h1>
          <p className="admin-subtitle">Immutable record of administrator, employee and client mutations. Secrets and message contents are never logged.</p>
        </div>
      </header>
      <form method="get" className="admin-actions" style={{ marginBottom: "1rem" }}>
        <label>
          Entity type{" "}
          <select className="admin-input" name="entityType" defaultValue={entityType ?? ""}>
            <option value="">All</option>
            {entityTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label>
          Search{" "}
          <input className="admin-input" type="search" name="q" defaultValue={q ?? ""} placeholder="Action, summary, actor…" />
        </label>
        <button type="submit" className="admin-button admin-button--primary">Filter</button>
      </form>
      <AuditTable entries={entries} />
    </div>
  );
}
