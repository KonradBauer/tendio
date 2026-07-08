import type { CompanyProfile, Tender } from "@/lib/db/schema";

export type MatchReasonKind = "cpv" | "keyword" | "region" | "budget";

export interface MatchReason {
  kind: MatchReasonKind;
  label: string;
}

export interface ScoreResult {
  score: number;
  reasons: MatchReason[];
}

const WEIGHTS: Record<MatchReasonKind, number> = {
  cpv: 40,
  keyword: 25,
  region: 25,
  budget: 10,
};

function significantCpvPrefix(code: string): string {
  const stripped = code.replace(/0+$/, "");
  return stripped.length > 0 ? stripped : code;
}

function findMatchingCpv(profileCodes: string[], tenderCodes: string[]): string | null {
  for (const profileCode of profileCodes) {
    const prefix = significantCpvPrefix(profileCode);
    const match = tenderCodes.find((tenderCode) => tenderCode.startsWith(prefix));
    if (match) return match;
  }
  return null;
}

function findMatchingKeyword(keywords: string[], haystack: string): string | null {
  const lowerHaystack = haystack.toLowerCase();
  return keywords.find((keyword) => lowerHaystack.includes(keyword.toLowerCase())) ?? null;
}

export function scoreTender(profile: CompanyProfile, tender: Tender): ScoreResult {
  const reasons: MatchReason[] = [];

  const matchedCpv = findMatchingCpv(profile.cpvCodes, tender.cpvCodes);
  if (matchedCpv) {
    reasons.push({ kind: "cpv", label: `Kod CPV: ${matchedCpv}` });
  }

  const matchedKeyword = findMatchingKeyword(profile.keywords, `${tender.title} ${tender.description}`);
  if (matchedKeyword) {
    reasons.push({ kind: "keyword", label: `Słowo kluczowe: ${matchedKeyword}` });
  }

  if (tender.province && profile.provinces.includes(tender.province)) {
    reasons.push({ kind: "region", label: `Region: ${tender.province}` });
  }

  if (
    tender.estimatedValue != null &&
    profile.budgetMin != null &&
    profile.budgetMax != null &&
    tender.estimatedValue >= profile.budgetMin &&
    tender.estimatedValue <= profile.budgetMax
  ) {
    reasons.push({ kind: "budget", label: "W widełkach budżetu" });
  }

  const score = reasons.reduce((sum, reason) => sum + WEIGHTS[reason.kind], 0);

  return { score, reasons };
}
