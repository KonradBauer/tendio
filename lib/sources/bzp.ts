import type { NormalizedTender } from "./types";
import { resolveBzpProvince } from "./province-map";

const BZP_BASE_URL = "https://ezamowienia.gov.pl/mo-board/api/v1/notice";
// Maksymalny dozwolony przez API (walidacja: "Page Size musi być <= 500").
const PAGE_SIZE = 500;
const DESCRIPTION_MAX_LENGTH = 8000;
const MAX_WINDOW_HOURS = 21 * 24;
const MIN_WINDOW_HOURS = 3;

interface BzpNoticeRaw {
  bzpNumber?: string;
  noticeNumber?: string;
  orderObject?: string;
  cpvCode?: string;
  organizationProvince?: string;
  organizationCity?: string;
  organizationName?: string;
  publicationDate?: string;
  submittingOffersDate?: string;
  htmlBody?: string;
  tenderId?: string;
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseCpvCodes(cpvCode: string | undefined): string[] {
  if (!cpvCode) return [];
  const matches = cpvCode.match(/\d{8}(?=-\d)/g);
  return matches ? [...new Set(matches)] : [];
}

function parseDate(value: string | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function mapBzpNotice(raw: BzpNoticeRaw): NormalizedTender | null {
  const sourceId = raw.bzpNumber;
  if (!sourceId || !raw.orderObject) return null;

  return {
    source: "bzp",
    sourceId,
    title: raw.orderObject,
    description: raw.htmlBody ? stripHtml(raw.htmlBody).slice(0, DESCRIPTION_MAX_LENGTH) : raw.orderObject,
    cpvCodes: parseCpvCodes(raw.cpvCode),
    province: resolveBzpProvince(raw.organizationProvince),
    city: raw.organizationCity ?? null,
    buyerName: raw.organizationName ?? null,
    estimatedValue: null,
    publicationDate: parseDate(raw.publicationDate),
    submissionDeadline: parseDate(raw.submittingOffersDate),
    url: raw.tenderId ? `https://ezamowienia.gov.pl/mp-client/tenders/${raw.tenderId}` : null,
  };
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 19);
}

async function fetchWindow(from: Date, to: Date): Promise<BzpNoticeRaw[]> {
  const url = new URL(BZP_BASE_URL);
  url.searchParams.set("NoticeType", "ContractNotice");
  url.searchParams.set("PublicationDateFrom", formatDate(from));
  url.searchParams.set("PublicationDateTo", formatDate(to));
  url.searchParams.set("PageSize", String(PAGE_SIZE));
  url.searchParams.set("PageNumber", "1");

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`BZP API zwróciło status ${response.status}`);
  }

  return response.json();
}

/**
 * BZP API ignoruje parametr PageNumber (zweryfikowane 2026-07-08: strony 1, 2, 999
 * zwracają identyczny pierwszy rekord) - paginacja przez strony jest niedostępna.
 * Zamiast tego okno czasowe rośnie od MIN_WINDOW_HOURS, dopóki wynik nie osiągnie
 * limitu PAGE_SIZE (sygnał obcięcia); używamy ostatniego kompletnego (nieobciętego)
 * wyniku, żeby zagwarantować brak luk w danych i maksymalną świeżość.
 */
export async function fetchBzpTenders(): Promise<NormalizedTender[]> {
  const to = new Date();
  let hours = MIN_WINDOW_HOURS;
  let lastComplete: BzpNoticeRaw[] = await fetchWindow(new Date(to.getTime() - hours * 60 * 60 * 1000), to);

  while (lastComplete.length < PAGE_SIZE && hours < MAX_WINDOW_HOURS) {
    hours = Math.min(hours * 2, MAX_WINDOW_HOURS);
    const from = new Date(to.getTime() - hours * 60 * 60 * 1000);
    const notices = await fetchWindow(from, to);
    if (notices.length >= PAGE_SIZE) break;
    lastComplete = notices;
  }

  const results: NormalizedTender[] = [];
  for (const notice of lastComplete) {
    const mapped = mapBzpNotice(notice);
    if (mapped) results.push(mapped);
  }
  return results;
}
