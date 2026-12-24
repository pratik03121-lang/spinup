import { WebsiteAudit } from "@/components/website-audit";

export const metadata = { title: "SEO audit" };

export default function EmployeeAuditPage() {
  return (
    <div className="employee-page">
      <header className="employee-page__head">
        <div>
          <p className="employee-eyebrow">Prospect tools</p>
          <h1>SEO audit</h1>
          <p>Audit any public website you are authorized to review and share the downloadable report.</p>
        </div>
      </header>
      <WebsiteAudit />
    </div>
  );
}
