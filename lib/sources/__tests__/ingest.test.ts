import { describe, expect, it, vi, beforeEach } from "vitest";
import type { NormalizedTender } from "../types";

const insertMock = vi.fn(() => ({
  values: vi.fn(() => ({
    onConflictDoUpdate: vi.fn().mockResolvedValue(undefined),
  })),
}));

vi.mock("@/lib/db", () => ({
  db: { insert: insertMock },
}));
vi.mock("@/lib/db/schema", () => ({ tenders: { source: "source", sourceId: "source_id" } }));

const fetchBzpTenders = vi.fn();
const fetchTedTenders = vi.fn();
vi.mock("../bzp", () => ({ fetchBzpTenders: () => fetchBzpTenders() }));
vi.mock("../ted", () => ({ fetchTedTenders: () => fetchTedTenders() }));

const sampleTender: NormalizedTender = {
  source: "ted",
  sourceId: "1",
  title: "Test",
  description: "Test",
  cpvCodes: [],
  province: null,
  city: null,
  buyerName: null,
  estimatedValue: null,
  publicationDate: null,
  submissionDeadline: null,
  url: null,
};

describe("ingestAllSources", () => {
  beforeEach(() => {
    insertMock.mockClear();
    fetchBzpTenders.mockReset();
    fetchTedTenders.mockReset();
  });

  it("błąd jednego źródła nie przerywa drugiego - drugie przetworzone, error w wyniku", async () => {
    fetchBzpTenders.mockRejectedValue(new Error("BZP API zwróciło status 500"));
    fetchTedTenders.mockResolvedValue([sampleTender]);

    const { ingestAllSources } = await import("../ingest");
    const results = await ingestAllSources();

    const bzp = results.find((r) => r.source === "bzp");
    const ted = results.find((r) => r.source === "ted");

    expect(bzp?.error).toBe("BZP API zwróciło status 500");
    expect(bzp?.upserted).toBe(0);
    expect(ted?.error).toBeUndefined();
    expect(ted?.upserted).toBe(1);
  });
});
