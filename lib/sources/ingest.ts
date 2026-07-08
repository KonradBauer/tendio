import { db } from "@/lib/db";
import { tenders } from "@/lib/db/schema";
import { fetchBzpTenders } from "./bzp";
import { fetchTedTenders } from "./ted";
import type { NormalizedTender, SourceIngestResult, TenderSource } from "./types";

async function upsertTenders(source: TenderSource, items: NormalizedTender[]): Promise<number> {
  for (const item of items) {
    await db
      .insert(tenders)
      .values({
        source: item.source,
        sourceId: item.sourceId,
        title: item.title,
        description: item.description,
        cpvCodes: item.cpvCodes,
        province: item.province,
        city: item.city,
        buyerName: item.buyerName,
        estimatedValue: item.estimatedValue,
        publicationDate: item.publicationDate,
        submissionDeadline: item.submissionDeadline,
        url: item.url,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [tenders.source, tenders.sourceId],
        set: {
          title: item.title,
          description: item.description,
          cpvCodes: item.cpvCodes,
          province: item.province,
          city: item.city,
          buyerName: item.buyerName,
          estimatedValue: item.estimatedValue,
          publicationDate: item.publicationDate,
          submissionDeadline: item.submissionDeadline,
          url: item.url,
          updatedAt: new Date(),
        },
      });
  }
  return items.length;
}

async function ingestSource(
  source: TenderSource,
  fetcher: () => Promise<NormalizedTender[]>
): Promise<SourceIngestResult> {
  try {
    const items = await fetcher();
    const upserted = await upsertTenders(source, items);
    return { source, fetched: items.length, upserted };
  } catch (err) {
    return {
      source,
      fetched: 0,
      upserted: 0,
      error: err instanceof Error ? err.message : "Nieznany błąd",
    };
  }
}

export async function ingestAllSources(): Promise<SourceIngestResult[]> {
  const [bzpResult, tedResult] = await Promise.all([
    ingestSource("bzp", fetchBzpTenders),
    ingestSource("ted", fetchTedTenders),
  ]);
  return [bzpResult, tedResult];
}
