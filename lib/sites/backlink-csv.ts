import type { CompetitorBacklink } from "./types";

type ParsedBacklinkCsv = {
  backlinks: CompetitorBacklink[];
  skippedRows: number;
  totalRows: number;
};

function parseRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let quoteClosed = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
          quoteClosed = true;
        }
      } else {
        cell += character;
      }
      continue;
    }

    if (quoteClosed && character !== "," && character !== "\r" && character !== "\n" && !/\s/.test(character)) {
      throw new Error("The CSV contains text after a closing quote.");
    }
    if (quoteClosed && (character === " " || character === "\t")) continue;

    if (character === '"') {
      if (cell.trim()) throw new Error("The CSV contains an unexpected quote.");
      quoted = true;
      continue;
    }
    if (character === ",") {
      row.push(cell.trim());
      cell = "";
      quoteClosed = false;
      continue;
    }
    if (character === "\r" || character === "\n") {
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
      quoteClosed = false;
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      continue;
    }
    cell += character;
  }

  if (quoted) throw new Error("The CSV has an unfinished quoted field.");
  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function headerKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findColumn(headers: string[], aliases: string[]) {
  const normalized = new Set(aliases.map(headerKey));
  return headers.findIndex((header) => normalized.has(headerKey(header)));
}

function httpUrl(value: string): string | null {
  const input = value.trim();
  if (!input) return null;

  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(input) ? input : `https://${input}`);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    const normalized = url.toString();
    return normalized.length <= 2048 ? normalized : null;
  } catch {
    return null;
  }
}

function hostname(value: string) {
  try {
    return new URL(value).hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  } catch {
    return "";
  }
}

function followValue(value: string): boolean | null {
  const normalized = value.trim().toLowerCase();
  if (["true", "yes", "1", "follow", "dofollow"].includes(normalized)) return true;
  if (["false", "no", "0", "nofollow"].includes(normalized) || normalized.includes("nofollow")) return false;
  return null;
}

function rankValue(value: string): number | null {
  const parsed = Number.parseFloat(value.trim().replace("%", ""));
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 ? Math.round(parsed) : null;
}

export function parseBacklinkCsv(text: string, competitorDomain: string): ParsedBacklinkCsv {
  const rows = parseRows(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) throw new Error("The CSV must include a header row and at least one backlink row.");

  const headers = rows[0];
  const sourceColumn = findColumn(headers, [
    "source url", "source page url", "referring page url", "referring url", "url from", "page from", "linking page", "url",
  ]);
  if (sourceColumn < 0) {
    throw new Error("Could not find a source URL column. Use a header such as Source URL or Referring page URL.");
  }

  const targetColumn = findColumn(headers, ["target url", "target page url", "destination url", "url to", "page to"]);
  const titleColumn = findColumn(headers, ["source title", "referring page title", "page title", "title"]);
  const anchorColumn = findColumn(headers, ["anchor", "anchor text", "link anchor"]);
  const followColumn = findColumn(headers, ["dofollow", "follow", "nofollow", "link type"]);
  const firstSeenColumn = findColumn(headers, ["first seen", "first seen date", "first seen at", "date found"]);
  const lastSeenColumn = findColumn(headers, ["last seen", "last seen date", "last seen at"]);
  const rankColumn = findColumn(headers, ["domain rank", "domain rating", "domain authority", "authority score", "domain strength", "dr", "as"]);

  const fallbackTarget = `https://${competitorDomain}/`;
  const backlinks: CompetitorBacklink[] = [];
  const unique = new Set<string>();
  let skippedRows = 0;

  for (const values of rows.slice(1)) {
    const sourceUrl = httpUrl(values[sourceColumn] ?? "");
    const targetInput = targetColumn >= 0 ? values[targetColumn] ?? "" : "";
    const targetUrl = targetInput ? httpUrl(targetInput) : fallbackTarget;
    if (!sourceUrl || !targetUrl) {
      skippedRows += 1;
      continue;
    }

    const targetHost = hostname(targetUrl);
    if (targetHost !== competitorDomain && !targetHost.endsWith(`.${competitorDomain}`)) {
      skippedRows += 1;
      continue;
    }

    const anchor = anchorColumn >= 0 ? (values[anchorColumn] || null) : null;
    const key = `${sourceUrl}\n${targetUrl}\n${anchor ?? ""}`.toLowerCase();
    if (unique.has(key)) {
      skippedRows += 1;
      continue;
    }
    if (backlinks.length >= 10000) {
      throw new Error("The CSV contains more than 10,000 unique backlink rows.");
    }
    unique.add(key);

    const firstSeen = firstSeenColumn >= 0 ? values[firstSeenColumn]?.slice(0, 80) || null : null;
    const lastSeen = lastSeenColumn >= 0 ? values[lastSeenColumn]?.slice(0, 80) || null : null;
    const sourceTitle = titleColumn >= 0 ? values[titleColumn]?.slice(0, 500) || null : null;

    backlinks.push({
      sourceUrl,
      sourceTitle,
      targetUrl,
      anchor: anchor?.slice(0, 1000) ?? null,
      dofollow: followColumn >= 0 ? followValue(values[followColumn] ?? "") : null,
      firstSeen,
      lastSeen,
      domainRank: rankColumn >= 0 ? rankValue(values[rankColumn] ?? "") : null,
    });
  }

  if (backlinks.length === 0) throw new Error("No valid backlinks were found for this competitor domain.");
  return {
    backlinks,
    skippedRows,
    totalRows: rows.length - 1,
  };
}

