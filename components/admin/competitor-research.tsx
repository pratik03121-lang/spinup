"use client";

import { useActionState, useState } from "react";
import {
  importCompetitorBacklinksCsvAction,
  removeCompetitorResearchAction,
  type ActionState,
} from "@/app/admin/actions";
import type { CompetitorBacklink, CompetitorResearch, Site } from "@/lib/sites/types";
import { AdminField, FormStatus, SubmitButton } from "./fields";
import { ConfirmSubmit } from "./confirm-submit";

const initial: ActionState = { ok: false };
const linksPerPage = 50;

function localTerms(site: Site) {
  return [
    site.business.address.neighbourhood,
    site.business.address.city,
    site.business.address.region,
  ].map((term) => term.trim()).filter((term) => term.length >= 3);
}

function normalizedText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function guestPostSignal(backlink: CompetitorBacklink) {
  const text = `${backlink.sourceTitle ?? ""} ${backlink.sourceUrl} ${backlink.anchor ?? ""}`.toLowerCase();
  if (/(guest[-_\s]?post|write[-_\s]?for[-_\s]?us|guest[-_\s]?(author|contributor)|contribut(or|e|ion)|submit[-_\s]?article)/i.test(text)) {
    return "Possible guest-post signal";
  }
  if (/(\/blog\/|\/article\/|\/journal\/|\/news\/|\/story\/|\/guide\/)/i.test(backlink.sourceUrl)) {
    return "Editorial-style page";
  }
  return "Review manually";
}

function localMatches(backlink: CompetitorBacklink, terms: string[]) {
  const text = normalizedText(`${backlink.sourceTitle ?? ""} ${backlink.sourceUrl} ${backlink.anchor ?? ""}`);
  return terms.filter((term) => text.includes(normalizedText(term)));
}

function CsvImportForm({ siteId }: { siteId: string }) {
  const [state, action] = useActionState(importCompetitorBacklinksCsvAction, initial);
  return (
    <form action={action} className="admin-form admin-competitor__form">
      <input type="hidden" name="siteId" value={siteId} />
      <AdminField label="Competitor website URL or domain">
        <input
          className="admin-input"
          name="competitorDomain"
          required
          maxLength={2048}
          placeholder="competitor.com"
        />
      </AdminField>
      <AdminField
        label="Backlink CSV"
        hint="Free import (no API cost). Up to 5 MB. Include a Source URL or Referring page URL column; target URL, anchor, follow status, dates and domain rank are optional."
      >
        <input className="admin-input" type="file" name="csvFile" accept=".csv,text/csv" required />
      </AdminField>
      <div className="admin-form__footer">
        <FormStatus state={state} />
        <SubmitButton pendingLabel="Importing…">Import CSV</SubmitButton>
      </div>
    </form>
  );
}

function BacklinkTable({
  research,
  site,
}: {
  research: CompetitorResearch;
  site: Site;
}) {
  const [page, setPage] = useState(0);
  const terms = localTerms(site);
  const start = page * linksPerPage;
  const rows = research.backlinks.slice(start, start + linksPerPage);
  const pageCount = Math.max(1, Math.ceil(research.backlinks.length / linksPerPage));

  return (
    <details className="admin-competitor__links">
      <summary>View backlinks ({research.backlinks.length})</summary>
      <div className="admin-report__table-wrap">
        <table className="admin-report__table">
          <thead>
            <tr>
              <th>Source page</th>
              <th>Target</th>
              <th>Anchor</th>
              <th>Link</th>
              <th>Rank</th>
              <th>Review signal</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((backlink, index) => {
              const matches = localMatches(backlink, terms);
              return (
                <tr key={`${backlink.sourceUrl}-${backlink.targetUrl}-${start + index}`}>
                  <td>
                    <a className="admin-text-link" href={backlink.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {backlink.sourceTitle || new URL(backlink.sourceUrl).hostname}
                    </a>
                    {matches.length > 0 && <small>Location match: {matches.join(", ")}</small>}
                  </td>
                  <td>
                    <a className="admin-text-link" href={backlink.targetUrl} target="_blank" rel="noopener noreferrer">
                      {new URL(backlink.targetUrl).pathname || "/"}
                    </a>
                  </td>
                  <td>{backlink.anchor || "—"}</td>
                  <td>{backlink.dofollow === null ? "Unknown" : backlink.dofollow ? "Follow" : "Nofollow"}</td>
                  <td>{backlink.domainRank ?? "—"}</td>
                  <td>{guestPostSignal(backlink)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pageCount > 1 && (
        <div className="admin-competitor__pagination">
          <button type="button" className="admin-button admin-button--small" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>Page {page + 1} of {pageCount}</span>
          <button
            type="button"
            className="admin-button admin-button--small"
            disabled={page >= pageCount - 1}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </details>
  );
}

function ResearchRecord({ research, site }: { research: CompetitorResearch; site: Site }) {
  const referringDomains = new Set(
    research.backlinks.map((backlink) => new URL(backlink.sourceUrl).hostname.toLowerCase().replace(/^www\./, "")),
  ).size;
  const guestPostCount = research.backlinks.filter((backlink) => guestPostSignal(backlink) === "Possible guest-post signal").length;
  const totalLabel = research.total === null
    ? `${research.backlinks.length} links loaded`
    : `${research.backlinks.length} of ${research.total} imported links loaded`;
  const checkedAt = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(new Date(research.checkedAt));

  return (
    <article className="admin-competitor__record">
      <div className="admin-competitor__record-head">
        <div>
          <h3>{research.domain}</h3>
          <p>CSV import · {checkedAt} UTC</p>
        </div>
        <div className="admin-competitor__record-actions">
          <form action={removeCompetitorResearchAction}>
            <input type="hidden" name="siteId" value={site.id} />
            <input type="hidden" name="researchId" value={research.id} />
            <ConfirmSubmit
              className="admin-text-link"
              message={`Remove the saved backlink data for ${research.domain}?`}
            >
              Remove data
            </ConfirmSubmit>
          </form>
        </div>
      </div>
      <div className="admin-competitor__metrics">
        <span>{totalLabel}</span>
        <span>{referringDomains} referring domains loaded</span>
        <span>{guestPostCount} possible guest-post signals</span>
      </div>
      {research.backlinks.length > 0 ? (
        <BacklinkTable research={research} site={site} />
      ) : (
        <p className="admin-hint">No backlink rows were imported for this competitor.</p>
      )}
    </article>
  );
}

function LocalOutreachIdeas({ site, records }: { site: Site; records: CompetitorResearch[] }) {
  const neighbourhood = site.business.address.neighbourhood.trim();
  const city = site.business.address.city.trim();
  const area = [neighbourhood, city].filter(Boolean).join(", ");
  const category = site.business.category.trim() || "local business";
  const anchorCounts = new Map<string, { label: string; count: number }>();
  for (const backlink of records.flatMap((record) => record.backlinks)) {
    const anchor = backlink.anchor?.trim();
    if (!anchor || anchor.length > 80 || /^(here|website|click here|read more)$/i.test(anchor)) continue;
    const key = anchor.toLowerCase();
    const current = anchorCounts.get(key);
    anchorCounts.set(key, { label: current?.label ?? anchor, count: (current?.count ?? 0) + 1 });
  }
  const anchorThemes = [...anchorCounts.values()].sort((left, right) => right.count - left.count).slice(0, 5);
  const focus = anchorThemes[0]?.label || category;
  const place = area || "your service area";
  const suggestedTitle = `A practical ${focus} guide for ${place}`;
  const queries = [
    {
      title: "Local editorial contribution",
      description: `Pitch an original ${category} guide written for readers in ${place}.`,
      query: `${area} ${category} local publication contributor`,
    },
    {
      title: "Guest article opportunities",
      description: "Look for publishers that accept expert contributions; verify their audience and editorial standards before pitching.",
      query: `${city || area} ${category} publication author guidelines`,
    },
    {
      title: "Community citations",
      description: `Find legitimate local associations, event calendars and directories relevant to ${site.business.name}.`,
      query: `${city || area} local business directory ${category}`,
    },
  ];

  return (
    <div className="admin-competitor__ideas">
      <h3>Location-based outreach ideas</h3>
      <p>These are search leads, not verified publishers or guaranteed placements. Review each site and earn links through useful, original contributions.</p>
      <div className="admin-competitor__idea-grid">
        {queries.map((item) => (
          <article key={item.title}>
            <h4>{item.title}</h4>
            <p>{item.description}</p>
            <a href={`https://www.google.com/search?q=${encodeURIComponent(item.query)}`} target="_blank" rel="noopener noreferrer">
              Search: {item.query} ↗
            </a>
          </article>
        ))}
      </div>
      {anchorThemes.length > 0 && (
        <p>
          Competitor anchor themes to research (not copy):{" "}
          {anchorThemes.map((theme) => `${theme.label} (${theme.count})`).join(" · ")}
        </p>
      )}
      <details className="seo-details admin-competitor__brief">
        <summary>Generate a local guest-post brief</summary>
        <div>
          <p><strong>Suggested title:</strong> {suggestedTitle}</p>
          <p><strong>Outline:</strong> practical local context; useful options for residents or visitors; an original checklist; reliable sources and editorial disclosures.</p>
          <p><strong>Outreach draft:</strong></p>
          <blockquote>
            Hi [Editor name], I represent {site.business.name}. Could I send an outline for an original article about {focus} for readers in {place}? It would be practical, locally relevant and written to your editorial guidelines. We would include a link only where it is genuinely useful and permitted.
          </blockquote>
        </div>
      </details>
      <p className="admin-hint">Guest-post labels are URL/title signals only. Verify the page and publisher manually; no outreach or publishing happens automatically.</p>
    </div>
  );
}

export function CompetitorResearchPanel({ site }: { site: Site }) {
  const records = site.offPage?.competitors ?? [];
  return (
    <section className="admin-form__section admin-competitor">
      <div className="admin-form__head">
        <div>
          <h2>Competitor backlinks & guest-post research</h2>
          <p>Import a public competitor&apos;s backlink CSV (free, no API key) to review referring pages and identify location-aware outreach leads.</p>
        </div>
      </div>

      <div className="admin-competitor__sources">
        <div>
          <h3>CSV import (free)</h3>
          <p>Import a backlink export from any source you use (Ahrefs, Semrush, Search Console links export, etc.). No paid API and no key required. The file stays on your server during import.</p>
          <CsvImportForm siteId={site.id} />
        </div>
      </div>

      {records.length > 0 ? (
        <div className="admin-competitor__records">
          <h3>Saved competitor research</h3>
          {records.map((research) => (
            <ResearchRecord key={research.id} research={research} site={site} />
          ))}
        </div>
      ) : (
        <p className="admin-competitor__empty">No competitor backlink data has been imported for this site.</p>
      )}

      <LocalOutreachIdeas site={site} records={records} />
    </section>
  );
}
