import type { NormalizedTender } from "./types";
import { resolveTedProvince } from "./province-map";

const TED_SEARCH_URL = "https://api.ted.europa.eu/v3/notices/search";
const PAGE_SIZE = 100;
// Ograniczone defensywnie - szeroka kwerenda (cała Polska, 21 dni) zwraca tysiące
// wyników; zbyt wiele sekwencyjnych żądań ryzykuje limit API (zaobserwowany 429).
const MAX_PAGES = 5;
const INGEST_WINDOW_DAYS = 21;

const REQUESTED_FIELDS = [
  "publication-number",
  "notice-title",
  "buyer-name",
  "classification-cpv",
  "place-of-performance",
  "publication-date",
  "links",
];

type MultilingualText = Partial<Record<string, string | string[]>>;

interface TedNoticeRaw {
  "publication-number"?: string;
  "notice-title"?: MultilingualText;
  "buyer-name"?: MultilingualText;
  "classification-cpv"?: string[];
  "place-of-performance"?: string[];
  "publication-date"?: string;
  links?: {
    html?: Record<string, string>;
  };
}

interface TedSearchResponse {
  notices: TedNoticeRaw[];
  totalNoticeCount: number;
}

function pickFirstText(dict: MultilingualText | undefined): string | null {
  if (!dict) return null;
  const preferred = dict.pol ?? dict.eng;
  const value = preferred ?? Object.values(dict)[0];
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function parsePublicationDate(value: string | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function mapTedNotice(raw: TedNoticeRaw): NormalizedTender | null {
  const sourceId = raw["publication-number"];
  const title = pickFirstText(raw["notice-title"]);
  if (!sourceId || !title) return null;

  const cpvCodes = raw["classification-cpv"] ? [...new Set(raw["classification-cpv"])] : [];
  const url = raw.links?.html?.POL ?? raw.links?.html?.ENG ?? null;

  return {
    source: "ted",
    sourceId,
    title,
    description: title,
    cpvCodes,
    province: resolveTedProvince(raw["place-of-performance"]),
    city: null,
    buyerName: pickFirstText(raw["buyer-name"]),
    estimatedValue: null,
    publicationDate: parsePublicationDate(raw["publication-date"]),
    submissionDeadline: null,
    url,
  };
}

function formatQueryDate(date: Date): string {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

export async function fetchTedTenders(): Promise<NormalizedTender[]> {
  const now = new Date();
  const from = new Date(now.getTime() - INGEST_WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const query = `(place-of-performance IN (POL)) AND (publication-date >= ${formatQueryDate(from)})`;
  const results: NormalizedTender[] = [];
  let fetchedCount = 0;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const response = await fetch(TED_SEARCH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        fields: REQUESTED_FIELDS,
        page,
        limit: PAGE_SIZE,
      }),
    });

    if (!response.ok) {
      throw new Error(`TED API zwróciło status ${response.status}`);
    }

    const data: TedSearchResponse = await response.json();
    if (!data.notices || data.notices.length === 0) break;

    fetchedCount += data.notices.length;
    for (const notice of data.notices) {
      const mapped = mapTedNotice(notice);
      if (mapped) results.push(mapped);
    }

    if (data.notices.length < PAGE_SIZE || fetchedCount >= data.totalNoticeCount) break;
  }

  return results;
}
