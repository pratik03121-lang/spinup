import Link from "next/link";
import { readSites } from "@/lib/sites/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Demo sites" };

export default async function EmployeeDemosPage() {
  const demos = (await readSites())
    .filter((site) => site.isDemo && site.status !== "archived")
    .sort((a, b) => a.business.name.localeCompare(b.business.name));

  return (
    <div className="employee-page">
      <header className="employee-page__head">
        <div>
          <p className="employee-eyebrow">Approved showcase</p>
          <h1>Demo sites</h1>
          <p>Read-only sites selected by the Master Admin for employee presentations.</p>
        </div>
      </header>
      {demos.length === 0 ? (
        <section className="employee-panel">
          <p className="employee-empty">No demo sites are available yet. Ask the Master Admin to add sites to the demo catalog.</p>
        </section>
      ) : (
        <div className="employee-demo-grid">
          {demos.map((site) => (
            <article className="employee-demo-card" key={site.id}>
              <div className="employee-demo-card__body">
                <p className="employee-eyebrow">{site.business.category}</p>
                <h2>{site.business.name}</h2>
                <p>{site.business.address.city}{site.business.address.neighbourhood ? ` · ${site.business.address.neighbourhood}` : ""}</p>
                <span className={`employee-badge employee-badge--${site.status}`}>{site.status}</span>
              </div>
              <div className="employee-demo-card__actions">
                <Link
                  className="employee-button employee-button--primary"
                  href={`/sites/${site.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Show demo ↗
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
