import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { companyProfile, tenders } from "@/lib/db/schema";
import type { CompanyProfile, Tender } from "@/lib/db/schema";
import { scoreTender } from "@/lib/matching/score";
import type { ScoreResult } from "@/lib/matching/score";

export async function getCompanyProfile(): Promise<CompanyProfile | null> {
  const rows = await db.select().from(companyProfile).limit(1);
  return rows[0] ?? null;
}

export interface RankedTender {
  tender: Tender;
  match: ScoreResult;
}

export async function getRankedTenders(): Promise<RankedTender[]> {
  const profile = await getCompanyProfile();
  const allTenders = await db.select().from(tenders).orderBy(desc(tenders.publicationDate));

  if (!profile) {
    return allTenders.map((tender) => ({ tender, match: { score: 0, reasons: [] } }));
  }

  return allTenders
    .map((tender) => ({ tender, match: scoreTender(profile, tender) }))
    .sort((a, b) => b.match.score - a.match.score);
}
