import { WebsiteAudit } from "@/components/website-audit";

export const metadata = { title: "SEO Audit" };

export default function AdminAuditPage() {
  return (
    <div className="admin-page">
      <header>
        <p className="admin-eyebrow">Master admin</p>
        <h1 className="admin-title">SEO Audit</h1>
      </header>
      <WebsiteAudit />
    </div>
  );
}
