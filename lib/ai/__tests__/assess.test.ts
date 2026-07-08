import { describe, expect, it, vi } from "vitest";
import { assessmentSchema, buildAssessmentPrompt, computeProfileHash } from "../assess";
import type { CompanyProfile, Tender } from "@/lib/db/schema";

vi.mock("ai", () => ({
  generateText: vi.fn(),
  Output: { object: vi.fn((config) => config) },
}));
vi.mock("@ai-sdk/google", () => ({ google: vi.fn((id: string) => ({ modelId: id })) }));

const profile: CompanyProfile = {
  id: 1,
  name: "Nexor Sp. z o.o.",
  industry: "Instalacje elektryczne i fotowoltaika (OZE)",
  keywords: ["fotowoltaika", "instalacja elektryczna"],
  cpvCodes: ["09331200", "45311000"],
  provinces: ["wielkopolskie"],
  budgetMin: 50000,
  budgetMax: 2000000,
  updatedAt: new Date(),
};

const tender: Tender = {
  id: 1,
  source: "bzp",
  sourceId: "test-1",
  title: "Montaż paneli fotowoltaicznych na budynku gminnym",
  description: "Zakres prac obejmuje instalację paneli PV oraz przyłącze energetyczne.",
  cpvCodes: ["09331200"],
  province: "wielkopolskie",
  city: "Poznań",
  buyerName: "Gmina Testowa",
  estimatedValue: 300000,
  publicationDate: null,
  submissionDeadline: null,
  url: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("buildAssessmentPrompt", () => {
  it("zawiera słowa kluczowe profilu i tytuł ogłoszenia", () => {
    const prompt = buildAssessmentPrompt(profile, tender);

    expect(prompt).toContain("Nexor Sp. z o.o.");
    expect(prompt).toContain("fotowoltaika");
    expect(prompt).toContain("instalacja elektryczna");
    expect(prompt).toContain("Montaż paneli fotowoltaicznych na budynku gminnym");
    expect(prompt).toContain("wielkopolskie");
  });
});

describe("computeProfileHash", () => {
  it("zwraca ten sam hash dla identycznego profilu niezależnie od kolejności list", () => {
    const reordered: CompanyProfile = {
      ...profile,
      keywords: [...profile.keywords].reverse(),
      cpvCodes: [...profile.cpvCodes].reverse(),
    };

    expect(computeProfileHash(profile)).toBe(computeProfileHash(reordered));
  });

  it("zwraca inny hash gdy zmienią się kody CPV", () => {
    const changed: CompanyProfile = { ...profile, cpvCodes: ["12345678"] };
    expect(computeProfileHash(profile)).not.toBe(computeProfileHash(changed));
  });
});

describe("assessmentSchema", () => {
  it("odrzuca odpowiedź niezgodną ze schematem (fitScore poza zakresem)", () => {
    const result = assessmentSchema.safeParse({
      summary: "Test",
      worthApplying: "tak",
      fitScore: 150,
      reasoning: "Test",
    });

    expect(result.success).toBe(false);
  });

  it("odrzuca nieprawidłową wartość worthApplying", () => {
    const result = assessmentSchema.safeParse({
      summary: "Test",
      worthApplying: "może",
      fitScore: 50,
      reasoning: "Test",
    });

    expect(result.success).toBe(false);
  });

  it("akceptuje poprawną odpowiedź", () => {
    const result = assessmentSchema.safeParse({
      summary: "Ogłoszenie dotyczy montażu paneli PV.",
      worthApplying: "tak",
      fitScore: 85,
      reasoning: "Zgodność CPV i regionu z profilem firmy.",
    });

    expect(result.success).toBe(true);
  });
});
