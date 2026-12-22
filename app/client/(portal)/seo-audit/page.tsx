import Link from "next/link";
import { WebsiteAudit } from "@/components/website-audit";

export const metadata = { title: "SEO Audit" };

export default function ClientAuditPage() {
  return (
    <div className="client-spinup-page">
      <Link href="/client" className="client-back-link">← Back to client dashboard</Link>
      <header className="client-spinup-heading">
        <h1>SEO Audit</h1>
      </header>
      <WebsiteAudit />
    </div>
  );
}
