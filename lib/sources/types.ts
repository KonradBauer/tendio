export type TenderSource = "bzp" | "ted";

export interface NormalizedTender {
  source: TenderSource;
  sourceId: string;
  title: string;
  description: string;
  cpvCodes: string[];
  province: string | null;
  city: string | null;
  buyerName: string | null;
  estimatedValue: number | null;
  publicationDate: Date | null;
  submissionDeadline: Date | null;
  url: string | null;
}

export interface SourceIngestResult {
  source: TenderSource;
  fetched: number;
  upserted: number;
  error?: string;
}
