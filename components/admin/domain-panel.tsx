import { ConfirmSubmit } from "./confirm-submit";
import { addDomainAction, removeDomainAction, setCanonicalDomainAction, verifyDomainAction } from "@/app/admin/domain-actions";
import { domainRecords, metaFor } from "@/lib/sites/domains";
import { planFor } from "@/lib/sites/plans";
import type { Site } from "@/lib/sites/types";

const STATUS_LABELS = { pending: "Pending verification", verifying: "Verifying", verified: "Verified", error: "Error", legacy: "Legacy (mapped before verification)" } as const;

/** Custom-domain management: add, DNS instructions, verify, canonical choice, remove. */
export function DomainPanel({ site, error }: { site: Site; error?: string }) {
  const plan = planFor(site);
  return (
    <section className="admin-panel" style={{ marginBottom: "1rem" }}>
      <div className="admin-panel__head">
        <div>
          <h2>Custom domains</h2>
          <p>
            Map a hostname, publish the DNS records below, then check verification. HTTPS is issued by your hosting
            provider after DNS resolves and the domain is attached in the host dashboard. Published sites route on
            mapped domains immediately; unverified domains are flagged here until their TXT record checks out.
          </p>
        </div>
      </div>
      {error && <p className="admin-alert admin-alert--error" role="alert">{error}</p>}
      {!site.domains.length && <p>No domains mapped. This site is reachable at its platform preview URL.</p>}
      <ul className="admin-page-list">
        {site.domains.map((domain, index) => {
          const meta = metaFor(site.domainMeta, domain);
          const status = meta?.status ?? "legacy";
          return (
            <li key={domain} className="admin-page-row">
              <div>
                <strong>{domain}</strong>{" "}
                <span className={`admin-pill ${status === "verified" ? "admin-pill--published" : "admin-pill--draft"}`}>{STATUS_LABELS[status]}</span>{" "}
                {index === 0 && <span className="admin-pill admin-pill--published">Canonical</span>}
                {meta?.error && <p style={{ color: "#a33a2c" }}>{meta.error}</p>}
                {meta?.lastCheckedAt && <small>Last checked {meta.lastCheckedAt.replace("T", " ").slice(0, 16)} UTC</small>}
                {meta?.token && (
                  <>
                    <p><strong>DNS records to publish:</strong></p>
                    <ul>
                      {domainRecords(domain, meta.token).map((record) => (
                        <li key={record.type + record.name}>
                          <code>{record.type} {record.name} → {record.value}</code>
                          {record.note && <small> — {record.note}</small>}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <div className="admin-row-actions" style={{ marginTop: "0.4rem" }}>
                  {index !== 0 && (
                    <form action={setCanonicalDomainAction} style={{ display: "inline" }}>
                      <input type="hidden" name="siteId" value={site.id} />
                      <input type="hidden" name="domain" value={domain} />
                      <button type="submit" className="admin-text-link">Make canonical</button>
                    </form>
                  )}
                  <form action={verifyDomainAction} style={{ display: "inline" }}>
                    <input type="hidden" name="siteId" value={site.id} />
                    <input type="hidden" name="domain" value={domain} />
                    <button type="submit" className="admin-text-link">Check DNS</button>
                  </form>
                  <form action={removeDomainAction} style={{ display: "inline" }}>
                    <input type="hidden" name="siteId" value={site.id} />
                    <input type="hidden" name="domain" value={domain} />
                    <ConfirmSubmit className="admin-text-link" message={`Remove domain ${domain} from this site?`}>
                      Remove
                    </ConfirmSubmit>
                  </form>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {plan.customDomains ? (
        <form action={addDomainAction} className="admin-row-actions" style={{ marginTop: "0.75rem" }}>
          <input type="hidden" name="siteId" value={site.id} />
          <label>
            New domain{" "}
            <input className="admin-input" name="domain" required placeholder="venue.com" />
          </label>
          <button type="submit" className="admin-button">Add domain</button>
        </form>
      ) : (
        <p className="admin-hint">{plan.name} does not include custom domains. Upgrade the plan under Settings to map one.</p>
      )}
    </section>
  );
}
